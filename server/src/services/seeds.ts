import { db, now, newId } from "../db.js";
import { getSeeds, getCountry } from "../knowledge/index.js";
import { countryAt } from "../geo/countries.js";

/** Insert starter locations from knowledge/seeds.json that are not in the database yet; refresh teaching notes on existing ones. */
export function syncSeeds() {
  let added = 0;
  const find = db.prepare("SELECT id FROM cases WHERE seed_id = ?");
  const insert = db.prepare(
    `INSERT INTO cases (id, title, lat, lng, country_code, country_name, region, notes, source, seed_id, tags_json, teaching_json, heading, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, '', 'seed', ?, ?, ?, ?, ?, ?)`,
  );
  const update = db.prepare("UPDATE cases SET teaching_json = ?, tags_json = ? WHERE seed_id = ?");
  db.transaction(() => {
    for (const s of getSeeds()) {
      const teaching = JSON.stringify({ headline: s.headline, notes: s.notes, lookFor: s.lookFor || [], difficulty: s.difficulty });
      const tags = JSON.stringify(s.tags || []);
      if (find.get(s.id)) {
        update.run(teaching, tags, s.id);
        continue;
      }
      const hit = countryAt(s.lat, s.lng);
      const code = s.country || hit?.code || null;
      const t = now();
      insert.run(newId("case_"), s.title, s.lat, s.lng, code, (code && getCountry(code)?.name) || hit?.name || null, (s as any).region || null, s.id, tags, teaching, (s as any).heading ?? null, t, t);
      added++;
    }
  })();
  return { added };
}
