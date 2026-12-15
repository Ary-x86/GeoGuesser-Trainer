import { useEffect, useState } from "react";
import clsx from "clsx";
import { Link } from "react-router";
import { CheckCircle2, ExternalLink, GraduationCap, KeyRound, Map, Receipt, Volume2, XCircle } from "lucide-react";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import { useToast } from "../lib/toast";
import { useAudio } from "../lib/audio/AudioProvider";
import type { SettingsDto, UsageDto } from "../lib/types";
import { META_EXPLAINER } from "../components/kind";
import { money } from "./Usage";
import { Button, Field, PageHeader, Panel, Spinner, Toggle, inputCls } from "../components/ui";

export default function Settings() {
  const { refresh, hideMeta, setHideMeta } = useConfig();
  const [usage, setUsage] = useState<UsageDto | null>(null);
  const toast = useToast();
  const a = useAudio();
  const [s, setS] = useState<SettingsDto | null>(null);
  const [llmKey, setLlmKey] = useState("");
  const [gKey, setGKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [test, setTest] = useState<{ kind: "llm" | "google"; ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState<"llm" | "google" | null>(null);

  useEffect(() => {
    api.settings().then(setS).catch((e) => toast("error", e.message));
    api.usage().then(setUsage).catch(() => {});
  }, [toast]);
  if (!s) return <Spinner className="size-6 text-sun" />;
  const preset = s.providers.find((p) => p.id === s.llm.provider);
  const L = (patch: Partial<SettingsDto["llm"]>) => setS({ ...s, llm: { ...s.llm, ...patch } });

  const save = async () => {
    setSaving(true);
    try {
      const body: any = {
        llm: {
          provider: s.llm.provider,
          baseUrl: s.llm.baseUrl,
          model: s.llm.model,
          thinking: s.llm.thinking,
          reasoningEffort: s.llm.reasoningEffort,
          maxImages: s.llm.maxImages,
          imageMaxSide: s.llm.imageMaxSide,
          temperature: s.llm.temperature,
          ...(llmKey ? { apiKey: llmKey } : {}),
        },
        nominatim: s.nominatim,
        ...(gKey ? { google: { mapsApiKey: gKey } } : {}),
      };
      setS(await api.saveSettings(body));
      setLlmKey("");
      setGKey("");
      await refresh();
      toast("ok", "Settings saved.");
    } catch (e: any) {
      toast("error", e.message);
    } finally {
      setSaving(false);
    }
  };

  const runTest = async (kind: "llm" | "google") => {
    setTesting(kind);
    setTest(null);
    try {
      const r = kind === "llm" ? await api.testLlm() : await api.testGoogle();
      setTest({ kind, ok: true, text: kind === "llm" ? `${(r as any).model} answered in ${(r as any).ms} ms: ${JSON.stringify((r as any).answer)}` : `Street View reachable (test panorama from ${(r as any).date || "unknown date"}).` });
    } catch (e: any) {
      setTest({ kind, ok: false, text: e.message });
    } finally {
      setTesting(null);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" lede="Keys stay on this machine, in data/settings.json. Nothing is sent anywhere except the provider you pick." />

      <Panel className="mb-6 p-6">
        <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-semibold">
          <GraduationCap size={18} className="text-sun" /> Learning
        </h2>
        <div className="space-y-5">
          <div>
            <Toggle
              checked={hideMeta}
              onChange={(v) => {
                void setHideMeta(v).then(() => toast("ok", v ? "Coverage meta is hidden everywhere." : "Coverage meta is shown again."));
              }}
              label="Hide coverage meta"
            />
            <p className="mt-2 max-w-2xl text-sm text-haze">
              {META_EXPLAINER} Turn this on to learn only what you could spot in the real world: clue lists, drills, case files and the elimination maps all leave meta out.
            </p>
          </div>
          <div>
            <Toggle
              checked={s.prefs.zoomPass}
              onChange={async (v) => {
                setS({ ...s, prefs: { ...s.prefs, zoomPass: v } });
                await api.saveSettings({ prefs: { zoomPass: v } });
              }}
              label="Zoom in on details during analysis"
            />
            <p className="mt-2 max-w-2xl text-sm text-haze">
              After the first look, the AI asks for close-ups of small things it couldn't read for sure (a stop sign's text, a plate, a pole) and checks them before writing the case file. Costs one extra,
              smaller request per case.
            </p>
          </div>
        </div>
      </Panel>

      <Panel className="mb-6 p-6">
        <div className="mb-1 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Receipt size={18} className="text-tide" /> Spending
          </h2>
          <Link to="/settings/usage" className="text-sm text-tide hover:underline">
            Full breakdown
          </Link>
        </div>
        {usage ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-night-deep/60 p-3">
              <div className="tabular font-display text-xl">{money(usage.llm.month.cost)}</div>
              <div className="text-xs text-haze">AI this month · {usage.llm.month.calls} requests</div>
            </div>
            <div className="rounded-xl bg-night-deep/60 p-3">
              <div className="tabular font-display text-xl">{money(usage.googleMonthBilledEstimate)}</div>
              <div className="text-xs text-haze">Google this month, after free tier</div>
            </div>
            <div className="rounded-xl bg-night-deep/60 p-3">
              <div className="tabular font-display text-xl">{money(usage.llm.all.cost)}</div>
              <div className="text-xs text-haze">AI since tracking began</div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-haze">Nothing recorded yet.</p>
        )}
        {s.pricing && <p className="mt-3 text-xs text-haze">{s.pricing}</p>}
      </Panel>

      <Panel className="mb-6 p-6">
        <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-semibold">
          <KeyRound size={18} className="text-sun" /> AI model
        </h2>
        <p className="mb-5 text-sm text-haze">The model reads your frames and writes the clue breakdown. It must accept images.</p>
        <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {s.providers.map((p) => (
            <button
              key={p.id}
              onClick={() => L({ provider: p.id, baseUrl: p.baseUrl, model: p.defaultModel })}
              className={clsx("cursor-pointer rounded-xl border px-3 py-2.5 text-sm transition", s.llm.provider === p.id ? "border-sun bg-sun/10 text-paper" : "border-ridge text-haze hover:text-paper")}
            >
              {p.label.replace(" (OpenAI-compatible)", "")}
            </button>
          ))}
        </div>
        {preset && <p className="mb-5 rounded-xl bg-night-deep/60 p-3 text-sm text-haze">{preset.notes}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Model" hint="Edit freely; any vision model id your provider serves.">
            <input className={inputCls} value={s.llm.model} onChange={(e) => L({ model: e.target.value })} />
          </Field>
          <Field label="Base URL">
            <input className={inputCls} value={s.llm.baseUrl} onChange={(e) => L({ baseUrl: e.target.value })} />
          </Field>
        </div>
        <div className="mt-4">
          <Field
            label="API key"
            hint={
              <>
                {s.llm.hasKey ? `Saved: ${s.llm.apiKey}. Type a new one to replace it.` : "Not set."}{" "}
                {preset?.keyUrl && (
                  <a href={preset.keyUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-tide hover:underline">
                    Get a key <ExternalLink size={12} />
                  </a>
                )}
              </>
            }
          >
            <input className={inputCls} type="password" autoComplete="off" value={llmKey} onChange={(e) => setLlmKey(e.target.value)} placeholder={s.llm.hasKey ? "••••••••" : "sk-…"} />
          </Field>
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {s.llm.provider === "deepseek" ? (
            <Toggle checked={s.llm.thinking} onChange={(v) => L({ thinking: v })} label="Thinking mode (slower, better reasoning)" />
          ) : (
            <Field label="Reasoning effort" hint="Leave blank for models without reasoning.">
              <select className={inputCls} value={s.llm.reasoningEffort} onChange={(e) => L({ reasoningEffort: e.target.value as any })}>
                <option value="">Model default</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </Field>
          )}
          <Field label={`Image size sent: ${s.llm.imageMaxSide}px`} hint="Bigger keeps sign text readable; costs more tokens.">
            <input type="range" min={768} max={2400} step={64} value={s.llm.imageMaxSide} onChange={(e) => L({ imageMaxSide: +e.target.value })} className="w-full accent-sun" />
          </Field>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Button variant="sun" onClick={save} disabled={saving}>
            {saving && <Spinner />} Save
          </Button>
          <Button onClick={() => runTest("llm")} disabled={testing !== null}>
            {testing === "llm" && <Spinner />} Test with a sample image
          </Button>
        </div>
        {test?.kind === "llm" && <TestResult {...test} />}
      </Panel>

      <Panel className="mb-6 p-6">
        <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-semibold">
          <Map size={18} className="text-tide" /> Google Maps
        </h2>
        <p className="mb-5 text-sm text-haze">
          Optional. Unlocks live Street View for capturing and for training rounds. In Google Cloud, enable <b className="text-paper">Maps JavaScript API</b> and{" "}
          <b className="text-paper">Street View Static API</b>, then restrict the key to your site's address (it is visible to the browser, as with every Maps website).
        </p>
        <Field
          label="API key"
          hint={
            <>
              {s.google.hasKey ? `Saved: ${s.google.mapsApiKey}.` : "Not set."}{" "}
              <a href="https://console.cloud.google.com/google/maps-apis/credentials" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-tide hover:underline">
                Google Cloud console <ExternalLink size={12} />
              </a>
            </>
          }
        >
          <input className={inputCls} type="password" autoComplete="off" value={gKey} onChange={(e) => setGKey(e.target.value)} placeholder={s.google.hasKey ? "••••••••" : "AIza…"} />
        </Field>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <Toggle checked={s.nominatim.enabled} onChange={(v) => setS({ ...s, nominatim: { enabled: v } })} label="Look up region names with OpenStreetMap (Nominatim)" />
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="sun" onClick={save} disabled={saving}>
            {saving && <Spinner />} Save
          </Button>
          <Button onClick={() => runTest("google")} disabled={testing !== null}>
            {testing === "google" && <Spinner />} Test Street View
          </Button>
        </div>
        {test?.kind === "google" && <TestResult {...test} />}
      </Panel>

      <Panel className="p-6">
        <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-semibold">
          <Volume2 size={18} className="text-ember" /> Sound
        </h2>
        <div className="space-y-4">
          <Toggle checked={a.sfxOn} onChange={a.toggleSfx} label="Sound effects" />
          <Field label={a.usingFiles ? "Track" : "Music station"}>
            <select className={inputCls} value={a.stationId} onChange={(e) => a.setStation(e.target.value)}>
              {a.stations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                  {st.mood ? ` (${st.mood})` : ""}
                </option>
              ))}
            </select>
          </Field>
          {a.usingFiles ? (
            <p className="text-sm text-haze">
              {a.credit}.{" "}
              {a.creditLink && (
                <a href={a.creditLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-tide hover:underline">
                  White Bat Audio on YouTube <ExternalLink size={12} />
                </a>
              )}{" "}
              Tracks play in order and loop as a playlist. Files live in <code className="rounded bg-dusk-2 px-1">data/music/</code>.
            </p>
          ) : (
            <p className="text-sm text-haze">
              The soundtrack isn't installed, so music is generated live in your browser. Run <code className="rounded bg-dusk-2 px-1">npm run assets</code> to download Karl Casey's synthwave (free to use with
              credit), or drop your own MP3/OGG/Opus files into <code className="rounded bg-dusk-2 px-1">data/music/</code>.
            </p>
          )}
        </div>
      </Panel>
    </div>
  );
}

function TestResult({ ok, text }: { ok: boolean; text: string }) {
  return (
    <div className={clsx("mt-4 flex gap-2 rounded-xl border p-3 text-sm break-words", ok ? "border-moss/40 bg-moss/10" : "border-alarm/40 bg-alarm/10")}>
      {ok ? <CheckCircle2 size={18} className="shrink-0 text-moss" /> : <XCircle size={18} className="shrink-0 text-alarm" />}
      <span className="min-w-0">{text}</span>
    </div>
  );
}
