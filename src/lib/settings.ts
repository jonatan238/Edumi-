import { useCallback, useEffect, useState } from "react";
import { db, errorText } from "./db";
import { parseJson } from "./format";
import { PAGE_IDS, type PageId } from "../shell/routes";

export interface Settings {
  [key: string]: string;
}

/** Preferencias guardadas en la tabla settings (sin credenciales). */
export function useSettings() {
  const [values, setValues] = useState<Settings>({});
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setValues(await db.settings());
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const set = useCallback(
    async (key: string, value: string) => {
      setValues((v) => ({ ...v, [key]: value }));
      try {
        await db.setSetting(key, value);
      } catch (e) {
        setError(errorText(e));
        void reload();
      }
    },
    [reload],
  );

  const visibleModules = parseJson<PageId[]>(values.visibleModules, [...PAGE_IDS]);
  return { values, set, error, visibleModules, reload };
}
