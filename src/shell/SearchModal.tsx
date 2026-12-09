import { useEffect, useMemo, useState } from "react";
import { db, type Row } from "../lib/db";
import { useTable } from "../lib/hooks";
import { Modal, TextInput, Chip } from "../ui";
import type { PageId } from "./routes";

interface Result {
  key: string;
  title: string;
  kind: string;
  page: PageId;
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Búsqueda global sobre cursos, ítems, juegos, planificaciones y recursos (sección 5.1). */
export function SearchModal({ open, onClose, onNavigate }: { open: boolean; onClose: () => void; onNavigate: (to: string) => void }) {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Record<string, Row[]>>({});
  const courses = useTable("courses");
  const items = useTable("items");
  const games = useTable("games");
  const plans = useTable("lesson_plans");
  const resources = useTable("resources");

  useEffect(() => {
    if (!open) return;
    setQuery("");
    void (async () => {
      const [c, i, g, p, r] = await Promise.all([
        db.list("courses"),
        db.list("items"),
        db.list("games"),
        db.list("lesson_plans"),
        db.list("resources"),
      ]);
      setRows({ courses: c, items: i, games: g, lesson_plans: p, resources: r });
    })();
  }, [open, courses.rows, items.rows, games.rows, plans.rows, resources.rows]);

  const results = useMemo<Result[]>(() => {
    const q = norm(query.trim());
    if (!q) return [];
    const out: Result[] = [];
    const add = (list: Row[] | undefined, pick: (r: Row) => string, kind: string, page: PageId) => {
      for (const r of list ?? []) {
        const title = pick(r);
        if (norm(title).includes(q)) out.push({ key: `${kind}-${r.id}`, title, kind, page });
      }
    };
    add(rows.courses, (r) => String(r.name ?? ""), "Curso", "cursos");
    add(rows.items, (r) => `${String(r.item_type)} · ${String(r.data).slice(0, 80)}`, "Ítem", "material");
    add(rows.games, (r) => String(r.name ?? ""), "Juego", "juegos");
    add(rows.lesson_plans, (r) => String(r.name ?? ""), "Planificación", "planificador");
    add(rows.resources, (r) => String(r.name ?? ""), "Recurso", "biblioteca");
    return out.slice(0, 30);
  }, [query, rows]);

  return (
    <Modal open={open} title="Buscar" onClose={onClose}>
      <TextInput autoFocus placeholder="Curso, ítem, juego, planificación o recurso…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="max-h-80 space-y-2 overflow-y-auto scroll-thin">
        {query.trim() === "" && <p className="text-sm text-slate-text">Escribí para buscar en todo el contenido.</p>}
        {query.trim() !== "" && results.length === 0 && <p className="text-sm text-slate-text">No hay resultados.</p>}
        {results.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => {
              onClose();
              onNavigate(r.page);
            }}
            className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white/70 px-4 py-3 text-left text-sm hover:bg-white"
          >
            <span className="truncate">{r.title}</span>
            <Chip tone="mist">{r.kind}</Chip>
          </button>
        ))}
      </div>
    </Modal>
  );
}
