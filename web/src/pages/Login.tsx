import { useState } from "react";
import { api } from "../lib/api";
import { Button, inputCls } from "../components/ui";
import { Wordmark } from "../components/Logo";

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
        <div className="space-y-4 p-6">
          <Wordmark />
          <h1 className="pt-2 font-display text-xl">This GeoTrainer is password-protected</h1>
          <input type="password" autoFocus className={inputCls} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
          {err && <p className="text-sm text-alarm">{err}</p>}
          <Button variant="sun" className="w-full" type="submit">
            Unlock
          </Button>
          <p className="text-xs text-haze">The password is the APP_PASSWORD set on the server.</p>
        </div>
      </form>
    </div>
  );
}
