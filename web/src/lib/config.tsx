import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";
import type { AppConfig, Category } from "./types";

interface ConfigCtx {
  config: AppConfig | null;
  refresh: () => Promise<void>;
  category: (id: string) => Category | undefined;
  /** Hide coverage-dependent "meta" clues everywhere (Settings → Learning). */
  hideMeta: boolean;
  setHideMeta: (v: boolean) => Promise<void>;
}
const Ctx = createContext<ConfigCtx>({ config: null, refresh: async () => {}, category: () => undefined, hideMeta: false, setHideMeta: async () => {} });

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const refresh = useCallback(async () => {
    try {
      setConfig(await api.config());
    } catch {
      /* auth screen handles 401 */
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const category = useCallback((id: string) => config?.categories.find((c) => c.id === id), [config]);
  const hideMeta = !!config?.prefs?.hideMeta;
  const setHideMeta = useCallback(
    async (v: boolean) => {
      setConfig((c) => (c ? { ...c, prefs: { ...c.prefs, hideMeta: v } } : c));
      await api.saveSettings({ prefs: { hideMeta: v } });
      await refresh();
    },
    [refresh],
  );
  return <Ctx.Provider value={{ config, refresh, category, hideMeta, setHideMeta }}>{children}</Ctx.Provider>;
}

export const useConfig = () => useContext(Ctx);
