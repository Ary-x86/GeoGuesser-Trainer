import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";
import type { AppConfig, Category } from "./types";

interface ConfigCtx {
  config: AppConfig | null;
  refresh: () => Promise<void>;
  category: (id: string) => Category | undefined;
}
const Ctx = createContext<ConfigCtx>({ config: null, refresh: async () => {}, category: () => undefined });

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
  return <Ctx.Provider value={{ config, refresh, category }}>{children}</Ctx.Provider>;
}

export const useConfig = () => useContext(Ctx);
