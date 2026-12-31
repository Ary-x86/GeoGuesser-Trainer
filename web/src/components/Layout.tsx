import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { ErrorBoundary } from "./ErrorBoundary";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { BookOpen, Camera, Compass, Crosshair, Earth, FolderOpen, House, Layers, Map as MapIcon, Menu, ScanEye, Settings2, Signpost, X, Images } from "lucide-react";
import { MusicDock } from "./MusicDock";
import { Wordmark } from "./Logo";
import { audio } from "../lib/audio/engine";
import { TRAININGS, TRAINING_IDS } from "../lib/trainings";

const NAV: { group?: string; items: { to: string; label: string; icon: typeof House; end?: boolean; /** Other pages that belong to this item. */ also?: string[] }[] }[] = [
  {
    items: [
      { to: "/", label: "Home", icon: House, end: true },
      { to: "/start", label: "Getting started", icon: Compass },
    ],
  },
  {
    group: "Play",
    items: [
      { to: "/train", label: "Train", icon: Crosshair },
      { to: "/drill", label: "Clue drills", icon: Layers },
      { to: "/photos", label: "Photo trainer", icon: Images },
      { to: "/trainings", label: "Basic trainings", icon: Signpost, also: TRAINING_IDS.map((id) => TRAININGS[id].path) },
    ],
  },
  {
    group: "Learn",
    items: [
      { to: "/maps", label: "Reference maps", icon: MapIcon },
      { to: "/atlas", label: "Country atlas", icon: Earth },
      { to: "/clues", label: "Clue bank", icon: ScanEye },
      { to: "/guides", label: "Guides", icon: BookOpen },
    ],
  },
  {
    group: "Build",
    items: [
      { to: "/capture", label: "Capture", icon: Camera },
      { to: "/cases", label: "Case files", icon: FolderOpen },
    ],
  },
  { items: [{ to: "/settings", label: "Settings", icon: Settings2 }] },
];

function Brand() {
  return (
    <NavLink to="/" className="flex items-center px-2" aria-label="GeoTrainer home">
      <Wordmark />
    </NavLink>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const section = `/${useLocation().pathname.split("/")[1]}`;
  return (
    <nav className="flex flex-col gap-4">
      {NAV.map((sec, i) => (
        <div key={i} className="flex flex-col gap-0.5">
          {sec.group && <div className="font-label px-3 pb-1 text-[12px] text-haze/70">{sec.group}</div>}
          {sec.items.map(({ to, label, icon: Icon, end, also }) => {
            const inside = !!also?.includes(section);
            return (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => {
            audio.play("click");
            onNavigate?.();
          }}
          className={({ isActive }) =>
            clsx(
              "group relative flex items-center gap-3 rounded-xl px-3 text-[15px] transition",
              isActive || inside ? "bg-dusk-2 text-paper" : "text-haze hover:bg-dusk/80 hover:text-paper",
              "py-2",
            )
          }
        >
          {({ isActive }) => (
            <>
              {(isActive || inside) && <motion.span layoutId="nav-bar" className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-sun" />}
              <Icon size={18} className={clsx(isActive || inside ? "text-sun" : "text-haze group-hover:text-paper")} />
              {label}
            </>
          )}
        </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function Layout() {
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);
  return (
    <div className="min-h-screen md:pl-[248px]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col justify-between gap-4 overflow-y-auto border-r border-ridge/50 bg-night-deep/70 px-3 py-5 backdrop-blur md:flex">
        <div className="space-y-6">
          <Brand />
          <NavList />
        </div>
        <MusicDock />
      </aside>

      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-ridge/50 bg-night/85 px-4 py-3 backdrop-blur md:hidden">
        <Brand />
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg p-2 text-haze hover:text-paper">
          <Menu />
        </button>
      </header>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 bg-night-deep/70 backdrop-blur md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="flex h-full w-[270px] flex-col justify-between bg-night px-3 py-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <Brand />
                  <button onClick={() => setOpen(false)} aria-label="Close menu" className="p-2 text-haze">
                    <X />
                  </button>
                </div>
                <NavList onNavigate={() => setOpen(false)} />
              </div>
              <MusicDock compact />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="mx-auto w-full max-w-[1240px] px-4 py-8 md:px-10 md:py-10">
        <motion.div key={loc.pathname.split("/")[1]} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}>
          <ErrorBoundary resetKey={loc.pathname}>
            <Outlet />
          </ErrorBoundary>
        </motion.div>
      </main>
    </div>
  );
}
