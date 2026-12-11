import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ArrowRightLeft, Maximize2, RotateCcw, Shuffle, UserX, Users, X } from "lucide-react";
import { db, errorText, type Row } from "../../lib/db";
import { bool, parseJson, toFlag } from "../../lib/format";
import { useLinks, useTable } from "../../lib/hooks";
import { setPendingTeams } from "../../lib/handoff";
import { ganador, setSonidoActivo, sonidoActivo, tictac } from "../../lib/sonido";
import { TEAM_PRESETS } from "../../domain/trivia";
import { angleDelta, eligibleParticipants, pickParticipant, remainingInRound, slicesPassed, wheelAngleFor, type Participant } from "../../domain/ruleta";
import { buildTeams, moveMember, pickLetter, pickNumber, pickWinners, type TeamPlan } from "../../domain/sorteo";
import type { PageProps } from "../../shell/types";
import { Button, Card, Chip, Empty, ErrorNotice, Field, PageHeader, Select, Tabs, TextArea, TextInput, Toggle } from "../../ui";

type Mode = "alumnos" | "preguntas" | "sorteos" | "equipos" | "letras";

const SPIN_MS = 2800;
const TEAM_COLORS = ["#F43F5E", "#3B82F6", "#10B981", "#8B5CF6", "#F97316", "#EC4899", "#06B6D4", "#64748B"];
const LETTERS = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ".split("");

/** Qué hace cada pestaña, para no tener que adivinarlo. */
const MODE_HINT: Record<Mode, string> = {
  alumnos: "Girá la rueda para elegir un alumno al azar. Los que ya salieron quedan marcados. Para proyectarla, usá «Pantalla grande».",
  preguntas: "Sacá una pregunta al azar de tus preguntas guardadas, útil para repasar en clase.",
  sorteos: "Elegí ganadores de un sorteo entre los alumnos del curso.",
  equipos: "Armá equipos al azar. Después podés llevarlos a Modo clase para llevar el marcador.",
  letras: "Sorteá una letra o un número al azar.",
};

/** Ruleta: alumnos, preguntas, sorteos, equipos y letras/números (sección 3.2). */
export default function RuletaPage({ params, navigate }: PageProps) {
  const courses = useTable("courses");
  const activeCourses = courses.rows.filter((c) => !bool(c.archived));
  const [courseId, setCourseId] = useState<string | null>(params.get("course"));
  const [mode, setMode] = useState<Mode>("alumnos");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId && activeCourses.length > 0) setCourseId(activeCourses[0].id);
  }, [courseId, activeCourses]);

  const course = courses.rows.find((c) => c.id === courseId);

  return (
    <>
      <PageHeader
        title="Ruleta"
        subtitle="Elegí alumnos, preguntas o ganadores al azar"
        actions={
          <Select className="!w-48" aria-label="Curso" value={courseId ?? ""} onChange={(e) => setCourseId(e.target.value || null)}>
            {activeCourses.length === 0 && <option value="">Sin cursos</option>}
            {activeCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {String(c.name)}
              </option>
            ))}
          </Select>
        }
      />
      <div className="mb-3">
        <Tabs<Mode>
          value={mode}
          onChange={setMode}
          items={[
            { id: "alumnos", label: "Alumnos" },
            { id: "preguntas", label: "Preguntas" },
            { id: "sorteos", label: "Sorteos" },
            { id: "equipos", label: "Equipos" },
            { id: "letras", label: "Letras y números" },
          ]}
        />
      </div>
      <p className="mb-3 text-xs text-slate-text">{MODE_HINT[mode]}</p>
      <ErrorNotice message={error} />

      {!course ? (
        <Empty>Primero creá un curso con alumnos en Cursos.</Empty>
      ) : mode === "alumnos" ? (
        <AlumnosMode courseId={course.id} courseName={String(course.name)} onError={setError} />
      ) : mode === "preguntas" ? (
        <PreguntasMode courseId={course.id} onError={setError} />
      ) : mode === "sorteos" ? (
        <SorteosMode courseId={course.id} />
      ) : mode === "equipos" ? (
        <EquiposMode courseId={course.id} courseName={String(course.name)} navigate={navigate} />
      ) : (
        <LetrasMode />
      )}
    </>
  );
}

function useParticipants(courseId: string): Participant[] {
  const students = useTable("students");
  return useMemo(
    () =>
      students.rows
        .filter((s) => s.course_id === courseId)
        .sort((a, b) => String(a.name).localeCompare(String(b.name), "es"))
        .map((s) => ({ id: s.id, name: String(s.name), active: bool(s.active) })),
    [students.rows, courseId],
  );
}

/* ---------- Alumnos y equipos ---------- */

type WheelItem = Participant & { color?: string };
type Source = "alumnos" | "equipos";

function AlumnosMode({ courseId, courseName, onError }: { courseId: string; courseName: string; onError: (m: string | null) => void }) {
  const students = useParticipants(courseId);
  const [source, setSource] = useState<Source>("alumnos");
  const [teamCount, setTeamCount] = useState(4);
  const [noRepeat, setNoRepeat] = useState(true);
  const [includeExcluded, setIncludeExcluded] = useState(false);
  const [drawn, setDrawn] = useState<string[]>([]);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [sound, setSound] = useState(sonidoActivo);
  const [big, setBig] = useState(false);
  const closeBig = useCallback(() => setBig(false), []);

  const isTeams = source === "equipos";
  const all = useMemo<WheelItem[]>(
    () =>
      isTeams
        ? Array.from({ length: teamCount }, (_, i) => ({
            id: `equipo-${i}`,
            name: TEAM_PRESETS[i]?.name ?? `Equipo ${i + 1}`,
            active: true,
            color: TEAM_COLORS[i % TEAM_COLORS.length],
          }))
        : students,
    [isTeams, teamCount, students],
  );

  // Al cambiar entre alumnos y equipos (o la cantidad de equipos), la ronda empieza de nuevo.
  useEffect(() => {
    setDrawn([]);
    setWinnerId(null);
  }, [source, teamCount]);

  const drawnValid = drawn.filter((id) => all.some((s) => s.id === id));
  const eligible = isTeams ? all : eligibleParticipants(all, { includeExcluded });
  const remaining = remainingInRound(eligible, drawnValid, { noRepeat });
  const winner = all.find((s) => s.id === winnerId) ?? null;
  const unidad = isTeams ? "equipos" : "alumnos";
  const contexto = isTeams ? `${teamCount} equipos` : courseName;

  const spin = () => {
    if (spinning) return;
    setMessage(null);
    const pick = pickParticipant(remaining);
    if (!pick) {
      setMessage(`Ya salieron todos los ${unidad} de esta ronda. Reiniciá la ronda para volver a girar.`);
      return;
    }
    const index = eligible.findIndex((s) => s.id === pick.id);
    setSpinning(true);
    setWinnerId(null);
    setRotation((r) => r - (r % 360) + wheelAngleFor(index, eligible.length, 6));
    window.setTimeout(() => {
      setSpinning(false);
      setWinnerId(pick.id);
      setDrawn((d) => [...d, pick.id]);
      ganador();
    }, SPIN_MS);
  };

  const toggleSound = (on: boolean) => {
    setSonidoActivo(on);
    setSound(on);
  };

  const excludeWinner = () => {
    if (!winner || isTeams) return;
    db.update("students", winner.id, { active: toFlag(false) })
      .then(() => setWinnerId(null))
      .catch((e) => onError(errorText(e)));
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="flex min-h-[460px] flex-col items-center justify-center gap-4">
        <Wheel
          size={300}
          items={eligible}
          drawnIds={drawnValid}
          rotation={rotation}
          spinning={spinning}
          disabled={spinning || eligible.length === 0}
          onSpin={spin}
          sound={sound && !big}
        />
        <div className="text-center">
          <div className="section-label">Seleccionado</div>
          <div className="mt-1 font-display text-2xl font-semibold">{winner ? winner.name : "—"}</div>
          <div className="mt-1 text-xs text-slate-text">
            {contexto} · Quedan {remaining.length} de {eligible.length} en esta ronda
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="primary" onClick={spin} disabled={spinning || eligible.length === 0}>
            Girar de nuevo
          </Button>
          {!isTeams && (
            <Button variant="secondary" icon={<UserX size={13} />} onClick={excludeWinner} disabled={!winner}>
              Excluir
            </Button>
          )}
          <Button variant="soft" icon={<Maximize2 size={13} />} onClick={() => setBig(true)} disabled={eligible.length === 0}>
            Pantalla grande
          </Button>
        </div>
        <p className="max-w-xs text-center text-xs text-slate-text">
          «Pantalla grande» muestra la rueda a todo el ancho para girarla frente a la clase. Se cierra con Esc.
        </p>
        <ErrorNotice message={message} />
        {big &&
          createPortal(
            <BigScreen
              items={eligible}
              drawnIds={drawnValid}
              rotation={rotation}
              spinning={spinning}
              onSpin={spin}
              winnerName={winner ? winner.name : null}
              remaining={remaining.length}
              total={eligible.length}
              contexto={contexto}
              sound={sound}
              onClose={closeBig}
            />,
            document.body,
          )}
      </Card>

      <Card className="space-y-4">
        <div className="space-y-2">
          <div className="section-label">Girar entre</div>
          <Tabs<Source>
            value={source}
            onChange={setSource}
            items={[
              { id: "alumnos", label: "Alumnos" },
              { id: "equipos", label: "Equipos" },
            ]}
          />
        </div>

        {isTeams ? (
          <div className="space-y-2">
            <div className="section-label">Equipos · {teamCount}</div>
            <div className="flex flex-wrap gap-1.5">
              {all.map((t) => (
                <span
                  key={t.id}
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${drawnValid.includes(t.id) ? "bg-tinta text-white" : "bg-white/80 text-tinta"}`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: t.color }} />
                  {t.name}
                </span>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-xl bg-white/70 px-3 py-2">
              <Button variant="ghost" onClick={() => setTeamCount((n) => Math.max(2, n - 1))} aria-label="Menos equipos">
                −
              </Button>
              <span className="font-display text-base font-semibold">{teamCount} equipos</span>
              <Button variant="ghost" onClick={() => setTeamCount((n) => Math.min(8, n + 1))} aria-label="Más equipos">
                +
              </Button>
            </div>
            <p className="text-xs text-slate-text">Cada equipo es una casilla de la rueda. Para armar equipos con alumnos, usá la pestaña Equipos.</p>
          </div>
        ) : (
          <div>
            <div className="section-label mb-1.5">Participantes · {eligible.length} de {all.length}</div>
            <div className="flex flex-wrap gap-1">
              {all.map((s) => {
                const isDrawn = drawnValid.includes(s.id);
                const tone = isDrawn ? "bg-tinta text-white" : s.active ? "bg-sky-hint text-tinta" : "bg-mist text-slate-text line-through";
                return (
                  <span key={s.id} className={`rounded-full px-2 py-0.5 text-xs ${tone}`}>
                    {s.name}
                  </span>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-slate-text">Celeste: disponible · Oscuro: ya salió · Gris: excluido</p>
          </div>
        )}

        <div className="space-y-2">
          <div className="section-label">Opciones</div>
          <div className="flex items-center justify-between text-xs">
            No repetir dentro de la ronda
            <Toggle checked={noRepeat} onChange={setNoRepeat} label="No repetir dentro de la ronda" />
          </div>
          {!isTeams && (
            <div className="flex items-center justify-between text-xs">
              Incluir alumnos excluidos
              <Toggle checked={includeExcluded} onChange={setIncludeExcluded} label="Incluir alumnos excluidos" />
            </div>
          )}
          <div className="flex items-center justify-between text-xs">
            Sonido de la ruleta
            <Toggle checked={sound} onChange={toggleSound} label="Sonido de la ruleta" />
          </div>
        </div>
        <Button
          variant="secondary"
          icon={<RotateCcw size={13} />}
          onClick={() => {
            setDrawn([]);
            setWinnerId(null);
          }}
        >
          Reiniciar ronda
        </Button>
      </Card>
    </div>
  );
}

/** Hace «tac» cada vez que una casilla pasa por el puntero: sigue el giro real que lee del navegador. */
function useWheelTicks(ref: RefObject<SVGSVGElement | null>, active: boolean, slices: number) {
  useEffect(() => {
    const el = ref.current;
    if (!active || !el || slices < 2) return;
    const slice = 360 / slices;
    let frame = 0;
    let prev: number | null = null;
    let total = 0;
    let lastStep = -1;
    const read = () => {
      const m = getComputedStyle(el).transform;
      const values = m.startsWith("matrix(") ? m.slice(7, -1).split(",").map(Number) : null;
      const deg = values ? (Math.atan2(values[1], values[0]) * 180) / Math.PI : 0;
      if (prev === null) prev = deg;
      total += angleDelta(prev, deg);
      prev = deg;
      const step = slicesPassed(total, slice);
      if (lastStep !== -1 && step !== lastStep) tictac();
      lastStep = step;
      frame = requestAnimationFrame(read);
    };
    frame = requestAnimationFrame(read);
    return () => cancelAnimationFrame(frame);
  }, [ref, active, slices]);
}

/** Rueda de alumnos o equipos. Se usa en la tarjeta y en la vista de pantalla grande. */
function Wheel({
  size,
  items,
  drawnIds,
  rotation,
  spinning,
  disabled,
  onSpin,
  dark = false,
  sound = false,
}: {
  size: number;
  items: WheelItem[];
  drawnIds: string[];
  rotation: number;
  spinning: boolean;
  disabled: boolean;
  onSpin: () => void;
  dark?: boolean;
  sound?: boolean;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  useWheelTicks(svgRef, spinning && sound, items.length);
  const center = size / 2;
  const radius = center - 6;
  const scale = size / 300;
  const slice = items.length > 0 ? 360 / items.length : 360;
  const point = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return { x: center + radius * Math.sin(a), y: center - radius * Math.cos(a) };
  };
  const sectorPath = (i: number) => {
    const start = point(i * slice);
    const end = point((i + 1) * slice);
    const large = slice > 180 ? 1 : 0;
    return `M ${center} ${center} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${large} 1 ${end.x} ${end.y} Z`;
  };
  // Nombres más grandes: con pocos alumnos se leen a distancia; con muchos se acortan.
  const fontBase = items.length > 14 ? 11 : items.length > 8 ? 13 : 15;
  const maxChars = items.length > 14 ? 12 : 16;

  return (
    <div className="relative max-w-full" style={{ width: size, height: size }}>
      <div className={`absolute left-1/2 -top-2 z-10 -translate-x-1/2 ${dark ? "text-white" : "text-tinta"}`} aria-hidden>
        <svg width={20 * scale} height={16 * scale} viewBox="0 0 28 24">
          <path d="M14 24 L0 0 L28 0 Z" fill="currentColor" />
        </svg>
      </div>
      <svg
        ref={svgRef}
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label="Rueda de sorteo"
        className="drop-shadow-sm"
        style={{ transform: `rotate(${rotation}deg)`, transition: spinning ? `transform ${SPIN_MS}ms cubic-bezier(0.17, 0.67, 0.2, 1)` : "none" }}
      >
        {items.map((s, i) => {
          const isDrawn = drawnIds.includes(s.id);
          const fill = isDrawn ? "#CBD5E1" : s.color ? `${s.color}99` : "#BFDBFE";
          const mid = (i + 0.5) * slice;
          const anchor = point(mid);
          const label = s.name.length > maxChars ? `${s.name.slice(0, maxChars - 1)}…` : s.name;
          return (
            <g key={s.id}>
              {items.length === 1 ? (
                <circle cx={center} cy={center} r={radius} fill={fill} stroke="#F8FAFC" strokeWidth={2} />
              ) : (
                <path d={sectorPath(i)} fill={fill} stroke="#F8FAFC" strokeWidth={2} />
              )}
              <text
                transform={`translate(${anchor.x * 0.92 + center * 0.08} ${anchor.y * 0.92 + center * 0.08}) rotate(${mid - 90})`}
                textAnchor="end"
                dominantBaseline="middle"
                fontSize={fontBase * scale}
                fontWeight={700}
                fill="#1E293B"
                style={{ pointerEvents: "none" }}
              >
                {label}
              </text>
            </g>
          );
        })}
        {items.length === 0 && <circle cx={center} cy={center} r={radius} fill="#E2E8F0" />}
      </svg>
      <button
        type="button"
        onClick={onSpin}
        disabled={disabled}
        style={{ width: size * 0.21, height: size * 0.21, fontSize: 11 * scale }}
        className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-slate-text font-bold tracking-wider text-white shadow-md transition-transform hover:scale-105 active:scale-95 disabled:opacity-50"
      >
        GIRAR
      </button>
    </div>
  );
}

/** Vista de pantalla grande para proyectar la rueda frente a la clase. Esc o el botón la cierran. */
function BigScreen({
  items,
  drawnIds,
  rotation,
  spinning,
  onSpin,
  winnerName,
  remaining,
  total,
  contexto,
  sound,
  onClose,
}: {
  items: WheelItem[];
  drawnIds: string[];
  rotation: number;
  spinning: boolean;
  onSpin: () => void;
  winnerName: string | null;
  remaining: number;
  total: number;
  contexto: string;
  sound: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const size = Math.round(Math.min(window.innerHeight * 0.74, window.innerWidth * 0.5));
  return (
    <div role="dialog" aria-modal="true" aria-label="Ruleta en pantalla grande" className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-[3vh] overflow-hidden bg-tinta p-[4vh] text-white lg:flex-row lg:gap-[5vw]">
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/25"
      >
        <X size={16} /> Cerrar (Esc)
      </button>
      <Wheel size={size} items={items} drawnIds={drawnIds} rotation={rotation} spinning={spinning} disabled={spinning || items.length === 0} onSpin={onSpin} dark sound={sound} />
      <div className="max-w-[90vw] text-center lg:max-w-[32vw]">
        <div className="text-[clamp(0.9rem,1.2vw,1.2rem)] uppercase tracking-widest text-sky-hint">Seleccionado</div>
        <div className="mt-3 font-display text-[clamp(2rem,5vw,5.5rem)] font-semibold leading-tight">{winnerName ?? "—"}</div>
        <div className="mt-4 text-[clamp(0.9rem,1.2vw,1.2rem)] text-white/70">
          {contexto} · Quedan {remaining} de {total} en esta ronda
        </div>
        <button
          type="button"
          onClick={onSpin}
          disabled={spinning || items.length === 0}
          className="mt-8 rounded-full bg-naranja px-10 py-4 font-display text-[clamp(1.1rem,1.6vw,1.6rem)] font-semibold text-white shadow-lg transition-transform hover:scale-105 active:scale-95 disabled:opacity-50"
        >
          {spinning ? "Girando…" : "¡GIRAR!"}
        </button>
      </div>
    </div>
  );
}

/* ---------- Preguntas ---------- */

function PreguntasMode({ courseId, onError }: { courseId: string; onError: (m: string | null) => void }) {
  const items = useTable("items");
  const collections = useTable("collections");
  const links = useLinks("item_collections", "item_id", "collection_id");
  const [collectionId, setCollectionId] = useState("");
  const [drawn, setDrawn] = useState<string[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  const pool = items.rows.filter(
    (r) =>
      r.item_type === "pregunta" &&
      r.deleted_at === null &&
      (r.course_id === courseId || r.course_id === null) &&
      (!collectionId || links.get(r.id)?.has(collectionId)),
  );
  const remaining = pool.filter((r) => !drawn.includes(r.id));
  const current: Row | undefined = pool.find((r) => r.id === currentId);
  const data = current ? parseJson<Record<string, unknown>>(current.data, {}) : {};

  const next = () => {
    const pick = pickParticipantLike(remaining);
    if (!pick) {
      setCurrentId(null);
      onError(pool.length === 0 ? null : "Ya salieron todas las preguntas de esta ronda.");
      return;
    }
    setDrawn((d) => [...d, pick.id]);
    setCurrentId(pick.id);
    setRevealed(false);
    onError(null);
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="flex min-h-[380px] flex-col justify-center gap-4 p-6">
        {current ? (
          <>
            <div className="section-label">Pregunta · {drawn.length} de {pool.length}</div>
            <p className="font-display text-xl font-semibold leading-snug">{String(data.enunciado ?? "")}</p>
            {revealed ? (
              <div className="rounded-xl bg-verde/10 p-3 text-[13px]">
                <span className="font-semibold text-verde-texto">Respuesta: </span>
                {String(data.respuesta_correcta ?? "")}
                {data.explicacion ? <p className="mt-1 text-slate-text">{String(data.explicacion)}</p> : null}
              </div>
            ) : (
              <Button variant="soft" className="self-start" onClick={() => setRevealed(true)}>
                Mostrar respuesta
              </Button>
            )}
          </>
        ) : (
          <Empty>{pool.length === 0 ? "No hay preguntas para este curso. Cargalas en Material didáctico." : "Tocá «Otra pregunta» para empezar."}</Empty>
        )}
        <div>
          <Button variant="primary" onClick={next} disabled={pool.length === 0}>
            {current ? "Otra pregunta" : "Sacar pregunta"}
          </Button>
        </div>
      </Card>
      <Card className="space-y-3">
        <Field label="Colección">
          <Select value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
            <option value="">Todas las colecciones</option>
            {collections.rows.map((c) => (
              <option key={c.id} value={c.id}>
                {String(c.name)}
              </option>
            ))}
          </Select>
        </Field>
        <p className="text-xs text-slate-text">Se usan las preguntas del contenido compartido del curso o sin curso. No se repiten dentro de la ronda.</p>
        <Button variant="ghost" icon={<RotateCcw size={13} />} onClick={() => { setDrawn([]); setCurrentId(null); setRevealed(false); }}>
          Reiniciar ronda
        </Button>
      </Card>
    </div>
  );
}

function pickParticipantLike(list: Row[]): Row | null {
  if (list.length === 0) return null;
  return list[Math.floor(Math.random() * list.length)];
}

/* ---------- Sorteos ---------- */

function SorteosMode({ courseId }: { courseId: string }) {
  const participants = useParticipants(courseId);
  const [useCourse, setUseCourse] = useState(true);
  const [custom, setCustom] = useState("");
  const [count, setCount] = useState(1);
  const [winners, setWinners] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);

  const names = useCourse
    ? participants.filter((p) => p.active).map((p) => p.name)
    : custom
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
  const available = names.filter((n) => !history.includes(n));

  const draw = () => {
    const picked = pickWinners(available, count);
    setWinners(picked);
    setHistory((h) => [...h, ...picked]);
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="flex min-h-[380px] flex-col items-center justify-center gap-4 p-6">
        {winners.length > 0 ? (
          <div className="flex flex-wrap justify-center gap-2">
            {winners.map((w) => (
              <span key={w} className="glass rounded-2xl px-5 py-3 font-display text-xl font-semibold">
                {w}
              </span>
            ))}
          </div>
        ) : (
          <Empty>{names.length === 0 ? "Cargá participantes o activá alumnos del curso." : "Elegí cuántos ganadores y tocá Sortear."}</Empty>
        )}
        <div className="flex gap-2">
          <Button variant="primary" icon={<Shuffle size={13} />} onClick={draw} disabled={available.length === 0}>
            Sortear
          </Button>
          <Button variant="ghost" icon={<RotateCcw size={13} />} onClick={() => { setHistory([]); setWinners([]); }}>
            Reiniciar
          </Button>
        </div>
        <p className="text-xs text-slate-text">Quedan {available.length} sin salir · Los ganadores no se repiten hasta reiniciar.</p>
      </Card>
      <Card className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          Usar alumnos del curso
          <Toggle checked={useCourse} onChange={setUseCourse} label="Usar alumnos del curso" />
        </div>
        {!useCourse && (
          <Field label="Participantes" hint="Uno por línea: personas, objetos o elementos.">
            <TextArea rows={6} value={custom} onChange={(e) => setCustom(e.target.value)} />
          </Field>
        )}
        <Field label="Cantidad de ganadores">
          <TextInput type="number" min={1} max={Math.max(1, names.length)} value={count} onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))} />
        </Field>
      </Card>
    </div>
  );
}

/* ---------- Equipos ---------- */

function EquiposMode({ courseId, courseName, navigate }: { courseId: string; courseName: string; navigate: (to: string) => void }) {
  const all = useParticipants(courseId);
  const [by, setBy] = useState<"cantidad" | "alumnos">("cantidad");
  const [amount, setAmount] = useState(4);
  const [includeExcluded, setIncludeExcluded] = useState(false);
  const [teams, setTeams] = useState<TeamPlan<Participant>[]>([]);
  const [seedKey, setSeedKey] = useState(0);

  const pool = eligibleParticipants(all, { includeExcluded });
  const perTeamLabel = pool.length > 0 && by === "cantidad" ? `Quedan ${Math.ceil(pool.length / amount)} por equipo` : "";

  const build = () => {
    setTeams(
      buildTeams(pool, by === "cantidad" ? { kind: "cantidad", teams: amount } : { kind: "alumnos", perTeam: amount }),
    );
    setSeedKey((k) => k + 1);
  };

  const move = (member: Participant, toIndex: number) => setTeams((t) => moveMember(t, member, toIndex));

  const sendToScoreboard = () => {
    setPendingTeams(teams.map((t, i) => ({ name: t.name, color: TEAM_COLORS[i % TEAM_COLORS.length] })));
    navigate("modo-clase");
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="min-h-[380px]">
        <div className="mb-3 flex items-center justify-between">
          <div className="section-label">Equipos armados · {teams.reduce((n, t) => n + t.members.length, 0)} alumnos</div>
          {teams.length > 0 && <span className="text-xs text-slate-text">Podés mover alumnos entre equipos antes de confirmar</span>}
        </div>
        {teams.length === 0 ? (
          <Empty>Elegí cómo dividir y tocá «Armar equipos».</Empty>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {teams.map((team, ti) => (
              <div key={`${seedKey}-${team.name}`} className="rounded-2xl bg-white/60 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-[13px] font-semibold">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: TEAM_COLORS[ti % TEAM_COLORS.length] }} />
                    {team.name}
                  </span>
                  <Chip>{team.members.length} alumnos</Chip>
                </div>
                <ul className="space-y-1">
                  {team.members.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs hover:bg-white/80">
                      {m.name}
                      <select
                        aria-label={`Mover a ${m.name}`}
                        value={ti}
                        onChange={(e) => move(m, Number(e.target.value))}
                        className="h-6 rounded-md border border-mist bg-white px-1 text-xs"
                      >
                        {teams.map((other, oi) => (
                          <option key={other.name} value={oi}>
                            {other.name}
                          </option>
                        ))}
                      </select>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="text-xs">
          <div className="section-label">Armado de equipos</div>
          <div className="mt-1 font-semibold">{courseName}</div>
          <div className="text-slate-text">{pool.length} activos</div>
        </div>
        <div className="flex gap-1.5">
          <Button variant={by === "cantidad" ? "soft" : "secondary"} className="flex-1" onClick={() => setBy("cantidad")}>
            Por equipos
          </Button>
          <Button variant={by === "alumnos" ? "soft" : "secondary"} className="flex-1" onClick={() => setBy("alumnos")}>
            Por alumnos
          </Button>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-white/70 px-3 py-2">
          <Button variant="ghost" onClick={() => setAmount((a) => Math.max(2, a - 1))} aria-label="Menos">
            −
          </Button>
          <span className="font-display text-base font-semibold">
            {amount} {by === "cantidad" ? (amount === 1 ? "equipo" : "equipos") : "por equipo"}
          </span>
          <Button variant="ghost" onClick={() => setAmount((a) => Math.min(12, a + 1))} aria-label="Más">
            +
          </Button>
        </div>
        {perTeamLabel && <p className="text-xs text-slate-text">{perTeamLabel}</p>}
        <div className="flex items-center justify-between text-xs">
          Incluir alumnos excluidos
          <Toggle checked={includeExcluded} onChange={setIncludeExcluded} label="Incluir alumnos excluidos" />
        </div>
        <div className="flex flex-wrap gap-1.5 pt-1">
          <Button variant="secondary" icon={<Shuffle size={13} />} onClick={build} disabled={pool.length < 2}>
            Mezclar de nuevo
          </Button>
          <Button variant="primary" icon={<Users size={13} />} onClick={build} disabled={pool.length < 2}>
            Armar equipos
          </Button>
        </div>
        <Button variant="soft" className="w-full" icon={<ArrowRightLeft size={13} />} onClick={sendToScoreboard} disabled={teams.length === 0}>
          Usar en el marcador
        </Button>
      </Card>
    </div>
  );
}

/* ---------- Letras y números ---------- */

function LetrasMode() {
  const [kind, setKind] = useState<"letras" | "numeros">("letras");
  const [min, setMin] = useState(1);
  const [max, setMax] = useState(20);
  const [result, setResult] = useState<string | null>(null);
  const [used, setUsed] = useState<string[]>([]);
  const [spinning, setSpinning] = useState(false);

  const draw = () => {
    if (spinning) return;
    setSpinning(true);
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks++;
      setResult(kind === "letras" ? LETTERS[Math.floor(Math.random() * LETTERS.length)] : String(pickNumber(min, max)));
      if (ticks >= 12) {
        window.clearInterval(timer);
        const final = kind === "letras" ? pickLetter(LETTERS, used) : String(pickNumber(min, max));
        setResult(final);
        if (kind === "letras" && final) setUsed((u) => [...u, final]);
        setSpinning(false);
      }
    }, 70);
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="flex min-h-[380px] flex-col items-center justify-center gap-4">
        <div className="font-display text-7xl font-semibold tabular-nums">{result ?? "—"}</div>
        <Button variant="primary" onClick={draw} disabled={spinning || (kind === "letras" && used.length >= LETTERS.length)}>
          {spinning ? "Girando…" : "Girar"}
        </Button>
        {kind === "letras" && <p className="text-xs text-slate-text">Usadas: {used.length ? used.join(" ") : "ninguna"}</p>}
      </Card>
      <Card className="space-y-3">
        <Tabs
          value={kind}
          onChange={setKind}
          items={[
            { id: "letras", label: "Letras" },
            { id: "numeros", label: "Números" },
          ]}
        />
        {kind === "numeros" && (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Desde">
              <TextInput type="number" value={min} onChange={(e) => setMin(Number(e.target.value) || 0)} />
            </Field>
            <Field label="Hasta">
              <TextInput type="number" value={max} onChange={(e) => setMax(Number(e.target.value) || 0)} />
            </Field>
          </div>
        )}
        <Button variant="ghost" icon={<RotateCcw size={13} />} onClick={() => { setUsed([]); setResult(null); }}>
          Reiniciar ronda
        </Button>
      </Card>
    </div>
  );
}
