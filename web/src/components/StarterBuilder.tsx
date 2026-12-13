import { useState } from "react";
import { Sparkles } from "lucide-react";
import { api } from "../lib/api";
import { useConfig } from "../lib/config";
import { useToast } from "../lib/toast";
import { Button, Panel, Spinner } from "./ui";
import { audio } from "../lib/audio/engine";

/** Captures 4 Street View frames for every starter location that has none, then queues AI analysis. */
export function StarterBuilder({ onDone }: { onDone?: () => void }) {
  const { config } = useConfig();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; failed: number } | null>(null);
  const run = async () => {
    setBusy(true);
    try {
      const { cases } = await api.cases({ source: "seed" });
      const todo = cases.filter((c) => !c.imageCount);
      setProgress({ done: 0, total: todo.length, failed: 0 });
      let failed = 0;
      for (const [i, c] of todo.entries()) {
        try {
          await api.autocapture(c.id, 4);
          audio.play("shutter");
        } catch {
          failed++;
        }
        setProgress({ done: i + 1, total: todo.length, failed });
      }
      if (config?.llm.ready) {
        const r = await api.analyzeAll();
        toast("ok", `Captured ${todo.length - failed} locations. ${r.queued} queued for AI analysis.`);
      } else toast("info", `Captured ${todo.length - failed} locations. Add an AI key in Settings to analyse them.`);
      audio.play("success");
      onDone?.();
    } catch (e: any) {
      toast("error", e.message);
    } finally {
      setBusy(false);
    }
  };
  const ready = !!config?.googleMapsKey;
  return (
    <Panel className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
      <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-ember/15 text-ember">
        <Sparkles />
      </div>
      <div className="flex-1">
        <h3 className="font-semibold">Build the starter library</h3>
        <p className="text-sm text-haze">
          GeoTrainer ships with hand-picked locations for the classic clues (Kyrgyzstan's car, Ghana's tape, Kenya's snorkel...). This grabs five Street View frames for each (four
          directions plus one looking down at the car) and sends them to the AI.
          {!ready && " Needs a Google Maps key first."}
        </p>
        {progress && (
          <div className="mt-3">
            <div className="h-1.5 overflow-hidden rounded-full bg-ridge">
              <div className="h-full bg-gradient-to-r from-ember to-sun transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 100}%` }} />
            </div>
            <p className="mt-1 text-xs text-haze">
              {progress.done} / {progress.total} captured{progress.failed ? `, ${progress.failed} without coverage` : ""}
            </p>
          </div>
        )}
      </div>
      <Button variant="sun" disabled={!ready || busy} onClick={run}>
        {busy ? <Spinner /> : null}
        {busy ? "Capturing" : "Build library"}
      </Button>
    </Panel>
  );
}
