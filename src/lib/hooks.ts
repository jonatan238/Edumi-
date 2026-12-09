import { useCallback, useEffect, useRef, useState } from "react";
import { db, errorText, subscribe, type LinkRow, type Row } from "./db";

/** Lee una tabla y se vuelve a leer cuando cambia. */
export function useTable<T extends Row = Row>(table: string, trashed = false) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setRows(await db.list<T>(table, trashed));
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [table, trashed]);

  useEffect(() => {
    void reload();
    return subscribe((changed) => {
      if (changed === table || changed === "*") void reload();
    });
  }, [reload, table]);

  return { rows, loading, error, reload };
}

/** Lee vínculos (muchos a muchos) como mapa: dueño -> conjunto de destinos. */
export function useLinks(linkTable: string, ownerKey: string, targetKey: string) {
  const [map, setMap] = useState<Map<string, Set<string>>>(new Map());

  const reload = useCallback(async () => {
    const rows: LinkRow[] = await db.links(linkTable);
    const next = new Map<string, Set<string>>();
    for (const r of rows) {
      const owner = r[ownerKey];
      if (!next.has(owner)) next.set(owner, new Set());
      next.get(owner)!.add(r[targetKey]);
    }
    setMap(next);
  }, [linkTable, ownerKey, targetKey]);

  useEffect(() => {
    void reload();
    return subscribe(() => void reload());
  }, [reload]);

  return map;
}

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * Edición sin botón de guardar (RF-02): cada cambio se escribe poco después de hacerlo.
 * Cuando cambia el registro seleccionado, se guardan los cambios pendientes del anterior.
 */
export function useRecordDraft<T extends Row>(table: string, record: T | undefined) {
  const [draft, setDraft] = useState<T | undefined>(record);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const idRef = useRef<string | undefined>(record?.id);
  const pending = useRef<Record<string, unknown>>({});
  const timer = useRef<number | undefined>(undefined);

  const flush = useCallback(async () => {
    const id = idRef.current;
    const patch = pending.current;
    pending.current = {};
    window.clearTimeout(timer.current);
    if (!id || Object.keys(patch).length === 0) return;
    setStatus("saving");
    try {
      await db.update(table, id, patch);
      setStatus("saved");
      setError(null);
    } catch (e) {
      setStatus("error");
      setError(errorText(e));
    }
  }, [table]);

  // Cambio de registro: primero se guarda lo pendiente del anterior.
  useEffect(() => {
    if (record && record.id !== idRef.current) {
      void flush();
      idRef.current = record.id;
      setDraft(record);
      setStatus("idle");
      setError(null);
    }
  }, [record, flush]);

  // Al salir de la pantalla, no se pierde nada.
  useEffect(() => () => void flush(), [flush]);

  const set = useCallback(
    (key: string, value: unknown) => {
      setDraft((d) => (d ? ({ ...d, [key]: value } as T) : d));
      pending.current[key] = value;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), 450);
    },
    [flush],
  );

  return { draft, set, flush, status, error };
}
