import { useState } from "react";
import { api } from "../lib/api";
import { Button, inputCls } from "../components/ui";
import { SynthSun } from "../components/SynthSun";

export default function Login({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <form
        className="w-full max-w-sm overflow-hidden rounded-3xl border border-ridge bg-dusk"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api.login(pw);
            onDone();
          } catch (x: any) {
            setErr(x.message);
          }
        }}
      >
        <SynthSun className="relative h-36" />
        <div className="space-y-4 p-6">
          <h1 className="font-display text-xl font-semibold">GeoTrainer is locked</h1>
          <input type="password" autoFocus className={inputCls} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
          {err && <p className="text-sm text-alarm">{err}</p>}
          <Button variant="sun" className="w-full" type="submit">
            Unlock
          </Button>
        </div>
      </form>
    </div>
  );
}
