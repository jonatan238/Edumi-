import { call } from "./backend";

export type Row = { id: string; created_at: string; updated_at: string; deleted_at: string | null } & Record<string, unknown>;
export type LinkRow = Record<string, string>;

type Listener = (table: string) => void;
const listeners = new Set<Listener>();

/** Avisa a las pantallas que deben volver a leer una tabla ("*" = todas). */
function notify(table: string) {
  listeners.forEach((fn) => fn(table));
}

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function errorText(e: unknown): string {
  if (typeof e === "string") return e;
  if (e instanceof Error) return e.message;
  return "Ocurrió un error inesperado.";
}

export const db = {
  async list<T extends Row = Row>(table: string, trashed = false): Promise<T[]> {
    return call<T[]>("db_list", { table, trashed });
  },
  async create<T extends Row = Row>(table: string, data: Record<string, unknown>): Promise<T> {
    const row = await call<T>("db_create", { table, data });
    notify(table);
    return row;
  },
  async update<T extends Row = Row>(table: string, id: string, data: Record<string, unknown>): Promise<T> {
    const row = await call<T>("db_update", { table, id, data });
    notify(table);
    return row;
  },
  async trash(table: string, id: string): Promise<void> {
    await call("db_trash", { table, id });
    notify(table);
  },
  async restore(table: string, id: string): Promise<void> {
    await call("db_restore", { table, id });
    notify(table);
  },
  async purge(table: string, id: string): Promise<void> {
    await call("db_purge", { table, id });
    notify(table);
  },
  async links(linkTable: string): Promise<LinkRow[]> {
    return call<LinkRow[]>("db_links_list", { linkTable });
  },
  async setLinks(linkTable: string, ownerId: string, targetIds: string[]): Promise<void> {
    await call("db_set_links", { linkTable, ownerId, targetIds });
    notify("*");
  },
  async settings(): Promise<Record<string, string>> {
    return call<Record<string, string>>("settings_all");
  },
  async setSetting(key: string, value: string): Promise<void> {
    await call("settings_set", { key, value });
  },
};

export async function pathExists(path: string): Promise<boolean> {
  return call<boolean>("path_exists", { path });
}
