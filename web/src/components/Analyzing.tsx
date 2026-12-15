import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { LogoMark } from "./Logo";

const LINES = [
  "Reading the signs…",
  "Checking which side the traffic keeps to…",
  "Measuring the sun against the compass…",
  "Squinting at blurred license plates…",
  "Counting holes in utility poles…",
  "Comparing bollards across Europe…",
  "Looking for the Google car in the mirror…",
  "Narrowing down the candidates…",
];

export function Analyzing({ status, stage }: { status: string; stage?: string | null }) {
  const [n, setN] = useState(0);
  const [t, setT] = useState(0);
  useEffect(() => {
    const a = setInterval(() => setN((x) => (x + 1) % LINES.length), 2600);
    const b = setInterval(() => setT((x) => x + 1), 1000);
    return () => (clearInterval(a), clearInterval(b));
  }, []);
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-ridge/70 bg-dusk/70 px-6 py-12 text-center">
      <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}>
        <LogoMark className="size-20 text-paper" />
      </motion.div>
      <p className="mt-6 font-display text-lg font-semibold">{status === "queued" ? "Waiting in the queue" : stage || "The AI is studying your frames"}</p>
      <motion.p key={n} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-1 text-haze">
        {LINES[n]}
      </motion.p>
      <p className="tabular mt-4 text-xs text-haze">{t}s · usually one to three minutes: a first look, close-ups if needed, then the write-up</p>
    </div>
  );
}
