import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import clsx from "clsx";
import { Link } from "react-router";
import { audio } from "../lib/audio/engine";
import type { CategoryId } from "../lib/types";

type Variant = "sun" | "ghost" | "outline" | "danger" | "tide";

const variants: Record<Variant, string> = {
  sun: "bg-gradient-to-b from-[#ff7ab3] to-sun text-night font-semibold shadow-[0_8px_30px_-10px_rgb(255_93_162/0.7)] hover:brightness-110",
  tide: "bg-tide text-night font-semibold hover:brightness-110",
  outline: "border border-ridge bg-dusk/60 text-paper hover:border-haze/60 hover:bg-dusk-2",
  ghost: "text-haze hover:text-paper hover:bg-dusk-2/70",
  danger: "border border-alarm/50 text-alarm hover:bg-alarm/10",
};

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; silent?: boolean }>(
  function Button({ variant = "outline", size = "md", className, silent, onClick, ...rest }, ref) {
    return (
      <button
        ref={ref}
        className={clsx(
          "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl transition duration-150 select-none active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45",
          size === "sm" && "h-8 px-3 text-sm",
          size === "md" && "h-10 px-4 text-[15px]",
          size === "lg" && "h-12 px-6 text-base",
          variants[variant],
          className,
        )}
        onClick={(e) => {
          if (!silent) audio.play("click");
          onClick?.(e);
        }}
        {...rest}
      />
    );
  },
);

export function LinkButton({ to, variant = "outline", size = "md", className, children }: { to: string; variant?: Variant; size?: "sm" | "md" | "lg"; className?: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      onClick={() => audio.play("click")}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-xl transition duration-150 active:scale-[0.98]",
        size === "sm" && "h-8 px-3 text-sm",
        size === "md" && "h-10 px-4 text-[15px]",
        size === "lg" && "h-12 px-6 text-base",
        variants[variant],
        className,
      )}
    >
      {children}
    </Link>
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx("rounded-[var(--radius-card)] border border-ridge/70 bg-dusk/70 backdrop-blur-sm", className)}>{children}</div>;
}

export function Spinner({ className }: { className?: string }) {
  return <span className={clsx("inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent", className)} aria-hidden />;
}

export function PageHeader({ title, lede, actions }: { title: string; lede?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl leading-tight font-semibold md:text-[2.4rem]">{title}</h1>
        {lede && <p className="mt-2 text-haze">{lede}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-ridge px-6 py-12 text-center">
      <p className="font-display text-lg">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-haze">{children}</div>}
      {action && <div className="mt-5 flex justify-center gap-2">{action}</div>}
    </div>
  );
}

export const CATEGORY_COLORS: Record<CategoryId, string> = {
  sun: "#ffb547",
  driving: "#ff8a5e",
  script: "#c39bff",
  signs: "#ff5da2",
  road_lines: "#f7e36b",
  bollards: "#ff6b8a",
  plates: "#7ab8ff",
  poles: "#b9a37a",
  car: "#4de1d2",
  vegetation: "#8ee07a",
  terrain: "#d9905b",
  architecture: "#e7c8a0",
  infrastructure: "#9fb3c8",
  vehicles: "#68d0ff",
  people: "#ffa0d0",
  landmarks: "#ffd36b",
  climate: "#a5c8ff",
  other: "#a59ed6",
};

export function CategoryChip({ id, label, small }: { id: CategoryId; label?: string; small?: boolean }) {
  const c = CATEGORY_COLORS[id] || "#a59ed6";
  return (
    <span
      className={clsx("inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap", small ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs")}
      style={{ borderColor: `${c}55`, color: c, background: `${c}14` }}
    >
      <span className="size-1.5 rounded-full" style={{ background: c }} />
      {label || id.replace("_", " ")}
    </span>
  );
}

export function StrengthMeter({ strength }: { strength: string }) {
  const n = { decisive: 4, strong: 3, medium: 2, weak: 1 }[strength] || 2;
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-haze" title={`${strength} clue`}>
      <span className="flex gap-0.5">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={clsx("h-2.5 w-1 rounded-sm", i <= n ? (n === 4 ? "bg-sun" : "bg-ember") : "bg-ridge")} />
        ))}
      </span>
      {strength}
    </span>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-paper">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-haze">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-xl border border-ridge bg-night-deep/70 px-3.5 py-2.5 text-paper placeholder:text-haze/60 outline-none transition focus:border-tide/70 focus:ring-2 focus:ring-tide/20";

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        audio.play("click");
        onChange(!checked);
      }}
      className="inline-flex cursor-pointer items-center gap-3 text-sm"
    >
      <span className={clsx("relative h-6 w-11 rounded-full transition", checked ? "bg-tide" : "bg-ridge")}>
        <span className={clsx("absolute top-0.5 size-5 rounded-full bg-paper transition-all", checked ? "left-[22px]" : "left-0.5")} />
      </span>
      {label}
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode; hint?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex flex-wrap rounded-xl border border-ridge bg-night-deep/60 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.hint}
          onClick={() => {
            audio.play("click");
            onChange(o.value);
          }}
          className={clsx("cursor-pointer rounded-lg px-3 py-1.5 text-sm transition", value === o.value ? "bg-dusk-2 text-paper shadow" : "text-haze hover:text-paper")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
