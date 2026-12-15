import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Pencil, Play, Plus, Star, Trash2 } from "lucide-react";
import { db, errorText, type Row } from "../../lib/db";
import { bool, parseJson, toFlag } from "../../lib/format";
import { useLinks, useTable } from "../../lib/hooks";
import { isPlayableKind } from "../../domain/games";
import type { PageProps } from "../../shell/types";
import { QUESTION_SPECS } from "../../domain/game-questions";
import { EJEMPLO_PREFIJO, EJEMPLOS, type ExampleGame } from "../../domain/juegos-ejemplo";
import { GameQuestions, type GameQuestionsHandle } from "./GameQuestions";
import { GameRunner, type Member } from "./GameRunner";
import { themeOf } from "./gameTheme";
import { GameScene } from "./scenes";

const RUNNER_KINDS = ["memory", "ahorcado", "ordenar_oraciones", "taboo", "jeopardy", "unir"];

/** Marca en la base que los juegos de ejemplo ya se instalaron: se crean una sola vez, de fábrica. */
const EJEMPLOS_INSTALADOS = "juegos_ejemplo_v1";
import { Button, ConfirmDialog, Empty, ErrorNotice, Field, Modal, PageHeader, Select, Tabs, TextInput, Toggle } from "../../ui";

interface GameType {
  id: string;
  label: string;
  tone: string;
  playable: boolean;
}

/** Los diez juegos de la sección 4. Solo los de opción múltiple se pueden jugar por ahora. */
export const GAME_TYPES: GameType[] = [
  { id: "trivia", label: "Trivia", tone: "bg-sky-hint text-azul-texto", playable: true },
  { id: "verdadero_falso", label: "Verdadero o falso", tone: "bg-verde/15 text-verde-texto", playable: true },
  { id: "completar_espacios", label: "Completar espacios", tone: "bg-azul/15 text-azul-texto", playable: true },
  { id: "ordenar_oraciones", label: "Ordenar oraciones", tone: "bg-verde/15 text-verde-texto", playable: true },
  { id: "detectar_errores", label: "Detectar errores", tone: "bg-rosa/12 text-rosa-texto", playable: true },
  { id: "jeopardy", label: "Jeopardy", tone: "bg-sky-hint text-azul-texto", playable: true },
  { id: "memory", label: "Memory", tone: "bg-rosa/12 text-rosa-texto", playable: true },
  { id: "ahorcado", label: "Ahorcado", tone: "bg-mist text-tinta", playable: true },
  { id: "taboo", label: "Taboo", tone: "bg-rosa/12 text-rosa-texto", playable: true },
  { id: "unir", label: "Unir con flechas", tone: "bg-violeta/15 text-violeta-texto", playable: true },
];

const typeOf = (id: string) => GAME_TYPES.find((t) => t.id === id) ?? GAME_TYPES[0];

const isExample = (g: Row) => String(g.name).startsWith(EJEMPLO_PREFIJO);

/** Instala los ejemplos una sola vez por sesión, aunque la página se monte dos veces (modo desarrollo). */
let instalacionEjemplos: Promise<void> | null = null;
function instalarEjemplos(): Promise<void> {
  if (!instalacionEjemplos) {
    instalacionEjemplos = (async () => {
      const settings = await db.settings();
      if (settings[EJEMPLOS_INSTALADOS] === "1") return;
      const existing = new Set((await db.list("games")).map((g) => String(g.name)));
      for (const example of EJEMPLOS) if (!existing.has(example.name)) await crearEjemplo(example);
      await db.setSetting(EJEMPLOS_INSTALADOS, "1");
    })().catch((e) => {
      instalacionEjemplos = null;
      throw e;
    });
  }
  return instalacionEjemplos;
}

/** Crea un juego de ejemplo con su colección y sus preguntas en inglés. */
async function crearEjemplo(example: ExampleGame) {
  const spec = QUESTION_SPECS[example.gameType];
  const game = await db.create("games", { name: example.name, game_type: example.gameType, favorite: toFlag(false), config: JSON.stringify({ timerSecs: 0 }) });
  const collection = await db.create("collections", { name: `Juego · ${example.name}` });
  await db.update("games", game.id, { collection_id: collection.id });
  for (const item of example.items) {
    const payload = { ...(spec.defaults ?? {}), ...item };
    const row = await db.create("items", { item_type: spec.itemType, language: "en", data: JSON.stringify(payload) });
    await db.setLinks("item_collections", row.id, [String(collection.id)]);
  }
}

/** Juegos guardados con filtro por tipo, favoritos y edición (sección 4.2 y pantalla 05). */
export default function JuegosPage({ navigate }: PageProps) {
  const games = useTable("games");
  const courses = useTable("courses");
  const links = useLinks("item_collections", "collection_id", "item_id");
  const [filter, setFilter] = useState<string>("todos");
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [pending, setPending] = useState<Row | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState<Row | null>(null);
  /* Los juegos de ejemplo vienen con el programa: se crean una vez, sin que la docente tenga que habilitarlos. */
  useEffect(() => {
    instalarEjemplos().catch((e) => setError(errorText(e)));
  }, []);

  /* Los ejemplos no se mezclan con «Todos»: cada uno vive en el apartado de su tipo. */
  const userGames = games.rows.filter((g) => !isExample(g));
  const visible = useMemo(
    () =>
      filter === "todos"
        ? userGames.sort((a, b) => Number(bool(b.favorite)) - Number(bool(a.favorite)))
        : games.rows
            .filter((g) => g.game_type === filter)
            .sort((a, b) => Number(isExample(b)) - Number(isExample(a)) || Number(bool(b.favorite)) - Number(bool(a.favorite))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [games.rows, filter],
  );
  const favorites = userGames.filter((g) => bool(g.favorite)).length;
  const items = useTable("items");
  const membersOf = (g: Row): Member[] => {
    const spec = QUESTION_SPECS[String(g.game_type)];
    const set = g.collection_id ? links.get(String(g.collection_id)) : undefined;
    if (!set) return [];
    return items.rows
      .filter((it) => set.has(String(it.id)) && (!spec || it.item_type === spec.itemType))
      .map((it) => ({ id: String(it.id), data: JSON.parse(typeof it.data === "string" ? it.data : "{}") as Record<string, unknown> }));
  };
  const questionCount = (g: Row) => {
    const spec = QUESTION_SPECS[String(g.game_type)];
    const set = g.collection_id ? links.get(String(g.collection_id)) : undefined;
    if (!set) return 0;
    return items.rows.filter((it) => set.has(String(it.id)) && (!spec || it.item_type === spec.itemType)).length;
  };

  const duplicate = async (game: Row) => {
    try {
      await db.create("games", {
        name: `${String(game.name)} (copia)`,
        game_type: game.game_type,
        course_id: game.course_id,
        unit_id: game.unit_id,
        collection_id: game.collection_id,
        config: game.config,
        favorite: 0,
      });
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <>
      <PageHeader
        title="Juegos"
        subtitle={`${userGames.length} juegos guardados · ${favorites} favoritos. Elegí el tipo, agregá preguntas y después tocá Jugar.`}
        actions={
          <Button variant="primary" icon={<Plus size={14} />} onClick={() => setEditing("new")}>
            Nuevo juego
          </Button>
        }
      />
      <ErrorNotice message={error} />
      {playing && (
        <div className="mb-3 flex items-center justify-between">
          <Button variant="secondary" onClick={() => setPlaying(null)}>Volver a juegos</Button>
          <span className="text-xs text-slate-text">Pantalla de juego · podés proyectarla desde esta ventana</span>
        </div>
      )}
      {playing ? (
        <div className="flex flex-1 flex-col">
          <GameRunner kind={String(playing.game_type)} members={membersOf(playing)} title={String(playing.name)} />
        </div>
      ) : (
      <>
      <div className="mb-3 overflow-x-auto scroll-thin">
        <Tabs
          value={filter}
          onChange={setFilter}
          items={[{ id: "todos", label: "Todos" }, ...GAME_TYPES.map((t) => ({ id: t.id, label: t.label, title: t.playable ? undefined : "Motor en desarrollo" }))]}
        />
      </div>

      {filter !== "todos" && visible.some(isExample) && (
        <div className="mb-3 rounded-2xl bg-white/80 px-4 py-3 text-sm text-slate-text">
          <span className="font-semibold text-tinta">Juego de ejemplo.</span> Viene incluido para que veas cómo funciona este tipo de juego. Podés jugarlo, editarlo o duplicarlo para crear el tuyo.
        </div>
      )}

      {visible.length === 0 ? (
        <Empty>No hay juegos de este tipo. Creá uno con «Nuevo juego».</Empty>
      ) : (
        <div className="grid content-start items-start gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {visible.map((g) => {
            const type = typeOf(String(g.game_type));
            const theme = themeOf(String(g.game_type));
            const runnable = RUNNER_KINDS.includes(String(g.game_type));
            const playable = type.playable && (runnable || isPlayableKind(String(g.game_type)));
            const course = courses.rows.find((c) => c.id === g.course_id);
            const days = g.last_used_at ? Math.max(0, Math.round((Date.now() - new Date(String(g.last_used_at)).getTime()) / 86400000)) : null;
            const pill = "rounded-full bg-white/75 px-2.5 py-0.5 text-xs font-medium";
            return (
              <article
                key={g.id}
                className="game-card game-surface flex flex-col gap-2 self-start rounded-[18px] border border-white/90 p-3 shadow-[0_12px_28px_-22px_rgba(30,41,59,0.4)]"
                style={{ background: `linear-gradient(150deg, ${theme.pastel}, #ffffff 95%)` }}
              >
                <div className="relative -mx-3 -mt-3 h-16 shrink-0 overflow-hidden rounded-t-[18px]">
                  <GameScene scene={theme.scene} />
                </div>
                <div className="relative flex items-start justify-between">
                  <span className="game-icon grid h-7 w-7 place-items-center rounded-lg text-white shadow-sm" style={{ background: theme.solid }}>
                    <Play size={13} />
                  </span>
                  <span className={pill} style={{ color: theme.ink }}>{type.label}</span>
                </div>
                <div className="relative">
                  <div className="font-display text-sm font-semibold leading-tight" style={{ color: theme.ink }}>{String(g.name)}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <span className={pill} style={{ color: theme.ink }}>{questionCount(g)} {questionCount(g) === 1 ? "pregunta" : "preguntas"}</span>
                    {isExample(g) && <span className={pill} style={{ color: theme.ink }}>Ejemplo</span>}
                    {course && <span className={pill} style={{ color: theme.ink }}>{String(course.name).split("·")[1]?.trim() ?? String(course.name)}</span>}
                    {days !== null && <span className={pill} style={{ color: theme.ink }}>Usado hace {days === 0 ? "hoy" : `${days} días`}</span>}
                  </div>
                </div>
                <div className="relative mt-auto flex items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-label={bool(g.favorite) ? "Quitar de favoritos" : "Marcar como favorito"}
                    onClick={() => db.update("games", g.id, { favorite: toFlag(!bool(g.favorite)) }).catch((e) => setError(errorText(e)))}
                    className="grid h-7 w-7 place-items-center rounded-full text-slate-text hover:bg-mist"
                  >
                    <Star size={14} className={bool(g.favorite) ? "fill-azul text-azul-texto" : ""} />
                  </button>
                  <div className="flex gap-1">
                    <Button variant="secondary" className="h-7 px-2.5" icon={<Pencil size={12} />} onClick={() => setEditing(g)}>
                      Editar
                    </Button>
                    <Button variant="ghost" className="h-7 px-2" aria-label="Duplicar" icon={<Copy size={12} />} onClick={() => duplicate(g)} />
                    <Button
                      variant="primary"
                      className="h-7 px-2.5"
                      icon={<Play size={12} />}
                      disabled={!playable}
                      title={playable ? undefined : "Este juego se completa en la capa 2"}
                      onClick={() => {
                        db.update("games", g.id, { last_used_at: new Date().toISOString() }).catch(() => undefined);
                        if (runnable) setPlaying(g);
                        else navigate(`modo-clase?game=${g.id}`);
                      }}
                    >
                      Jugar
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      </>
      )}

      {editing && (
        <GameEditor
          key={editing === "new" ? "new" : editing.id}
          game={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onDelete={(g) => setPending(g)}
          onError={setError}
        />
      )}

      <ConfirmDialog
        open={pending !== null}
        title="Mover a la papelera"
        message={`«${pending ? String(pending.name) : ""}» se mueve a la papelera. Podés restaurarlo desde Configuración.`}
        confirmLabel="Mover a la papelera"
        danger
        onCancel={() => setPending(null)}
        onConfirm={async () => {
          if (!pending) return;
          try {
            await db.trash("games", pending.id);
            setEditing(null);
          } catch (e) {
            setError(errorText(e));
          }
          setPending(null);
        }}
      />
    </>
  );
}

function GameEditor({ game, onClose, onDelete, onError }: { game: Row | null; onClose: () => void; onDelete: (g: Row) => void; onError: (m: string | null) => void }) {
  const courses = useTable("courses");
  const collections = useTable("collections");
  const [saved, setSaved] = useState<Row | null>(game);
  const [name, setName] = useState(game ? String(game.name) : "");
  const [type, setType] = useState(game ? String(game.game_type) : "trivia");
  const [collectionId, setCollectionId] = useState(game?.collection_id ? String(game.collection_id) : "");
  const [courseId, setCourseId] = useState(game?.course_id ? String(game.course_id) : "");
  const [favorite, setFavorite] = useState(game ? bool(game.favorite) : false);
  const config = parseJson<{ timerSecs?: number }>(game?.config, {});
  const [minutes, setMinutes] = useState(String(Math.round((config.timerSecs ?? 0) / 60)));
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const questionsRef = useRef<GameQuestionsHandle>(null);

  const save = async () => {
    if (!name.trim()) {
      setLocalError("Ponele un nombre al juego.");
      return;
    }
    setSaving(true);
    setLocalError(null);
    try {
      const data = {
        name: name.trim(),
        game_type: type,
        collection_id: collectionId || null,
        course_id: courseId || null,
        favorite: toFlag(favorite),
        config: JSON.stringify({ timerSecs: Math.max(0, Math.round(Number(minutes) * 60)) || 0 }),
      };
      if (saved) {
        await db.update("games", saved.id, data);
        const draftError = await questionsRef.current?.flushDraft();
        if (draftError) {
          setLocalError(draftError);
          return;
        }
        onClose();
      } else {
        const row = await db.create("games", data);
        setSaved(row);
        setNotice("Juego guardado. Ahora agregá sus preguntas abajo.");
      }
    } catch (e) {
      setLocalError(errorText(e));
    } finally {
      setSaving(false);
    }
    onError(null);
  };

  return (
    <Modal
      open
      title={saved ? "Editar juego" : "Nuevo juego"}
      onClose={onClose}
      footer={
        <>
          {saved && (
            <Button variant="danger" icon={<Trash2 size={13} />} onClick={() => onDelete(saved)}>
              Eliminar
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            {saved ? "Cerrar" : "Cancelar"}
          </Button>
          <Button variant="primary" onClick={save} disabled={saving}>
            {saved ? "Guardar cambios" : "Guardar juego"}
          </Button>
        </>
      }
    >
      <ErrorNotice message={localError} />
      {notice && <p className="rounded-xl bg-verde/10 px-3 py-2 text-xs text-verde-texto">{notice}</p>}
      <Field label="Nombre">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Trivia · Present Perfect" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tipo de juego">
          <Select value={type} onChange={(e) => setType(e.target.value)} disabled={saved !== null}>
            {GAME_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
                {t.playable ? "" : " (en desarrollo)"}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Curso">
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Sin curso</option>
            {courses.rows
              .filter((c) => !bool(c.archived))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {String(c.name)}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Colección de preguntas" hint="Se crea sola al agregar la primera pregunta.">
          <Select value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
            <option value="">Sin colección</option>
            {collections.rows.map((c) => (
              <option key={c.id} value={c.id}>
                {String(c.name)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Tiempo (min)" hint="0 = sin límite">
          <TextInput type="number" min={0} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </Field>
      </div>
      <div className="flex items-center justify-between text-xs">
        Marcar como favorito
        <Toggle checked={favorite} onChange={setFavorite} label="Marcar como favorito" />
      </div>
      {saved ? (
        <GameQuestions ref={questionsRef} game={saved} onError={setLocalError} onCollection={(id) => setCollectionId(id)} />
      ) : (
        <p className="text-xs text-slate-text">Guardá el juego para poder agregar sus preguntas.</p>
      )}
    </Modal>
  );
}
