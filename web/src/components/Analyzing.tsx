import { useEffect, useState } from "react";
import { motion } from "motion/react";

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

export function Analyzing({ status }: { status: string }) {
  const [n, setN] = useState(0);
  const [t, setT] = useState(0);
  useEffect(() => {
    const a = setInterval(() => setN((x) => (x + 1) % LINES.length), 2600);
    const b = setInterval(() => setT((x) => x + 1), 1000);
    return () => (clearInterval(a), clearInterval(b));
  }, []);
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-ridge/70 bg-dusk/70 px-6 py-12 text-center">
      <div className="relative size-28">
        <motion.div className="absolute inset-0 rounded-full bg-gradient-to-b from-ember to-sun" animate={{ scale: [1, 1.06, 1] }} transition={{ duration: 2.4, repeat: Infinity }} />
        {[0, 1, 2, 3].map((i) => (
          <motion.div key={i} className="absolute inset-x-0 h-[3px] bg-dusk" style={{ top: `${56 + i * 11}%` }} animate={{ y: [0, 10, 0] }} transition={{ duration: 3, repeat: Infinity, delay: i * 0.2 }} />
        ))}
      </div>
      <p className="mt-6 font-display text-lg font-semibold">{status === "queued" ? "Waiting in the queue" : "The AI is studying your frames"}</p>
      <motion.p key={n} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-1 text-haze">
        {LINES[n]}
      </motion.p>
      <p className="tabular mt-4 text-xs text-haze">{t}s · usually 20–90 seconds with thinking mode on</p>
    </div>
  );
}
