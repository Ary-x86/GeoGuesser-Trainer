/**
 * Sanity-check knowledge/seeds.json: every seed must fall inside its stated country and, if a Google key
 * is configured, have an outdoor Street View panorama within 5 km. Run: npm run seed:check -w server
 */
import { loadKnowledge, getSeeds, getCountry } from "../knowledge/index.js";
import { countryAt } from "../geo/countries.js";
import { getSettings } from "../config.js";
import { panoMetadata } from "../services/images.js";

loadKnowledge();
const seeds = getSeeds();
const withGoogle = Boolean(getSettings().google.mapsApiKey);
let problems = 0;
for (const s of seeds) {
  const hit = countryAt(s.lat, s.lng);
  const issues: string[] = [];
  if (!getCountry(s.country)) issues.push(`no knowledge-base entry for ${s.country}`);
  if (hit?.code !== s.country) issues.push(`point is in ${hit?.code ?? "the sea"}, not ${s.country}`);
  if (withGoogle) {
    const meta = await panoMetadata(s.lat, s.lng, 5000).catch(() => null);
    if (!meta) issues.push("no Street View within 5 km");
  }
  if (issues.length) {
    problems++;
    console.log(`✗ ${s.id}: ${issues.join("; ")}`);
  }
}
console.log(`${seeds.length} seeds checked${withGoogle ? " (with Street View lookups)" : " (no Google key: coverage not checked)"}, ${problems} with problems.`);
process.exit(problems ? 1 : 0);
