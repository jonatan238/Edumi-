import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Shuffle } from "lucide-react";
import { Button, Card, Chip, Empty } from "../../ui";
import { TEAM_PRESETS, shuffle } from "../../domain/trivia";

export interface Member {
  id: string;
  data: Record<string, unknown>;
}

const str = (v: unknown) => String(v ?? "").trim();
const pick = <T,>(list: T[]): T | null => (list.length ? list[Math.floor(Math.random() * list.length)] : null);

/** Juegos que se juegan en la pantalla del docente (Memory, Ahorcado, Ordenar, Taboo, Jeopardy). */
export function GameRunner({ kind, members, title }: { kind: string; members: Member[]; title: string }) {
  if (kind === "memory") return <MemoryGame members={members} title={title} />;
  if (kind === "ahorcado") return <HangmanGame members={members} title={title} />;
  if (kind === "ordenar_oraciones") return <SentenceGame members={members} title={title} />;
  if (kind === "taboo") return <TabooGame members={members} title={title} />;
  if (kind === "jeopardy") return <JeopardyGame members={members} title={title} />;
  return <Empty>Este tipo de juego todavía no tiene una pantalla de juego.</Empty>;
}

function Frame({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <Card className="flex min-h-[520px] flex-col gap-4 p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="font-display text-lg font-semibold">{title}</div>
        <div className="flex gap-2">{actions}</div>
      </div>
      {children}
    </Card>
  );
}

/* ---------- Memory ---------- */

function MemoryGame({ members, title }: { members: Member[]; title: string }) {
  const pairs = useMemo(
    () => members.map((m) => ({ a: str(m.data.elemento_a), b: str(m.data.elemento_b) })).filter((p) => p.a && p.b),
    [members],
  );
  const [seed, setSeed] = useState(0);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);

  const cards = useMemo(() => {
    const set = shuffle(pairs.slice(0, 8), Math.random);
    const list = set.flatMap((p, i) => [
      { pair: i, text: p.a },
      { pair: i, text: p.b },
    ]);
    return shuffle(list, Math.random);
    // seed fuerza un tablero nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pairs, seed]);

  useEffect(() => {
    setFlipped([]);
    setMatched([]);
    setMoves(0);
  }, [seed, pairs]);

  useEffect(() => {
    if (flipped.length !== 2) return;
    const [x, y] = flipped;
    setMoves((m) => m + 1);
    if (cards[x].pair === cards[y].pair) {
      setMatched((list) => [...list, cards[x].pair]);
      setFlipped([]);
      return;
    }
    const t = window.setTimeout(() => setFlipped([]), 900);
    return () => window.clearTimeout(t);
  }, [flipped, cards]);

  if (pairs.length < 2) return <Empty>Necesitás al menos 2 pares. Agregalos en el editor del juego.</Empty>;
  const done = matched.length === Math.min(pairs.length, 8);
  const reset = () => setSeed((s) => s + 1);

  return (
    <Frame title={title} actions={<Button variant="secondary" icon={<Shuffle size={13} />} onClick={reset}>Nuevo tablero</Button>}>
      <div className="flex gap-2">
        <Chip tone="blue">Jugadas {moves}</Chip>
        <Chip tone="mist">Pares {matched.length} de {Math.min(pairs.length, 8)}</Chip>
      </div>
      <div className="grid flex-1 grid-cols-4 content-center gap-3">
        {cards.map((c, i) => {
          const isOpen = flipped.includes(i) || matched.includes(c.pair);
          return (
            <button
              key={i}
              type="button"
              disabled={isOpen || flipped.length === 2}
              onClick={() => setFlipped((f) => [...f, i])}
              className={`grid h-24 place-items-center rounded-2xl px-2 text-center text-sm font-semibold transition-all duration-300 ${
                isOpen ? (matched.includes(c.pair) ? "bg-verde/20 text-tinta" : "bg-sky-hint text-tinta") : "glass text-slate-text hover:-translate-y-0.5"
              }`}
            >
              {isOpen ? c.text : "?"}
            </button>
          );
        })}
      </div>
      {done && <p className="text-center font-display text-lg font-semibold text-verde">¡Terminaron en {moves} jugadas!</p>}
    </Frame>
  );
}

/* ---------- Ahorcado ---------- */

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const MAX_LIVES = 6;

function HangmanGame({ members, title }: { members: Member[]; title: string }) {
  const words = useMemo(
    () => members.map((m) => ({ word: str(m.data.texto).toUpperCase(), hint: str(m.data.pista) })).filter((w) => /^[A-Z]+$/.test(w.word)),
    [members],
  );
  const [current, setCurrent] = useState<{ word: string; hint: string } | null>(() => pick(words));
  const [guessed, setGuessed] = useState<string[]>([]);

  useEffect(() => {
    setCurrent(pick(words));
    setGuessed([]);
  }, [words]);

  const guess = (letter: string) => {
    if (!current || guessed.includes(letter)) return;
    setGuessed((g) => [...g, letter]);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toUpperCase();
      if (k.length === 1 && k >= "A" && k <= "Z") guess(k);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (words.length === 0) return <Empty>Agregá palabras (sin espacios ni números) en el editor del juego.</Empty>;
  if (!current) return null;
  const wrong = [...new Set(guessed.filter((l) => !current.word.includes(l)))];
  const lives = MAX_LIVES - wrong.length;
  const won = current.word.split("").every((l) => guessed.includes(l));
  const lost = lives <= 0;
  const next = () => {
    setCurrent(pick(words.filter((w) => w.word !== current.word)) ?? pick(words));
    setGuessed([]);
  };

  return (
    <Frame title={title} actions={<Button variant="secondary" icon={<RotateCcw size={13} />} onClick={next}>Otra palabra</Button>}>
      <div className="flex gap-2">
        <Chip tone="rose">Vidas {lives}</Chip>
        <Chip tone="mist">Pista: {current.hint || "sin pista"}</Chip>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-6">
        <div className="flex flex-wrap justify-center gap-2 font-display text-4xl font-semibold tracking-widest">
          {current.word.split("").map((l, i) => (
            <span key={i} className="w-9 border-b-2 border-tinta/40 text-center">
              {guessed.includes(l) || lost ? l : ""}
            </span>
          ))}
        </div>
        <div className="text-sm text-slate-text">Letras erradas: {wrong.join(" ") || "ninguna"}</div>
        {won && <p className="font-display text-lg font-semibold text-verde">¡Muy bien!</p>}
        {lost && <p className="font-display text-lg font-semibold text-rosa">Era {current.word}</p>}
        <div className="grid max-w-2xl grid-cols-9 gap-2">
          {LETTERS.map((l) => (
            <button
              key={l}
              type="button"
              disabled={guessed.includes(l) || won || lost}
              onClick={() => guess(l)}
              className="h-10 rounded-xl bg-white/80 text-sm font-semibold hover:bg-white disabled:opacity-35"
            >
              {l}
            </button>
          ))}
        </div>
      </div>
    </Frame>
  );
}

/* ---------- Ordenar oraciones ---------- */

function SentenceGame({ members, title }: { members: Member[]; title: string }) {
  const sentences = useMemo(
    () => members.map((m) => str(m.data.texto).replace(/[[\]]/g, "")).filter(Boolean),
    [members],
  );
  const [index, setIndex] = useState(0);
  const [order, setOrder] = useState<number[]>([]);
  const [result, setResult] = useState<"ok" | "no" | null>(null);

  const words = useMemo(() => (sentences[index] ?? "").split(/\s+/).filter(Boolean), [sentences, index]);

  useEffect(() => {
    setOrder([]);
    setResult(null);
  }, [index, sentences]);

  const pool = words.map((_, i) => i).filter((i) => !order.includes(i));
  const shuffled = useMemo(() => shuffle(words.map((_, i) => i), Math.random), [words]);
  const poolSorted = shuffled.filter((i) => !order.includes(i));

  if (sentences.length === 0) return <Empty>Agregá oraciones en el editor del juego.</Empty>;
  const check = () => {
    const built = order.map((i) => words[i]).join(" ");
    setResult(built === words.join(" ") ? "ok" : "no");
  };
  const next = () => setIndex((i) => (i + 1) % sentences.length);

  return (
    <Frame title={title} actions={<Button variant="secondary" onClick={next}>Otra oración</Button>}>
      <div className="flex flex-1 flex-col items-center justify-center gap-6">
        <div className="min-h-[72px] w-full max-w-3xl rounded-2xl border-2 border-dashed border-silver p-4">
          <div className="flex flex-wrap gap-2">
            {order.map((i) => (
              <button key={i} type="button" onClick={() => { setOrder((o) => o.filter((x) => x !== i)); setResult(null); }} className="rounded-xl bg-sky-hint px-3 py-1.5 text-base font-semibold">
                {words[i]}
              </button>
            ))}
          </div>
        </div>
        <div className="flex max-w-3xl flex-wrap justify-center gap-2">
          {poolSorted.map((i) => (
            <button key={i} type="button" onClick={() => { setOrder((o) => [...o, i]); setResult(null); }} className="rounded-xl bg-white/80 px-3 py-1.5 text-base font-semibold hover:bg-white">
              {words[i]}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button variant="primary" onClick={check} disabled={pool.length > 0}>Comprobar</Button>
          <Button variant="ghost" icon={<RotateCcw size={13} />} onClick={() => { setOrder([]); setResult(null); }}>Reiniciar</Button>
        </div>
        {result === "ok" && <p className="font-display text-lg font-semibold text-verde">¡Correcto!</p>}
        {result === "no" && <p className="font-semibold text-rosa">Todavía no está en orden. Probá de nuevo.</p>}
      </div>
    </Frame>
  );
}

/* ---------- Taboo ---------- */

function TabooGame({ members, title }: { members: Member[]; title: string }) {
  const cards = useMemo(
    () =>
      members
        .map((m) => ({ word: str(m.data.texto), banned: str(m.data.terminos_prohibidos).split(",").map((x) => x.trim()).filter(Boolean) }))
        .filter((c) => c.word),
    [members],
  );
  const [card, setCard] = useState<{ word: string; banned: string[] } | null>(() => pick(cards));
  const [score, setScore] = useState(0);
  const [passed, setPassed] = useState(0);

  useEffect(() => {
    setCard(pick(cards));
  }, [cards]);

  if (cards.length === 0) return <Empty>Agregá palabras con términos prohibidos en el editor del juego.</Empty>;
  const next = () => setCard(pick(cards.filter((c) => c.word !== card?.word)) ?? pick(cards));

  return (
    <Frame title={title} actions={<Chip tone="blue">Aciertos {score}</Chip>}>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        {card ? (
          <>
            <div className="font-display text-5xl font-semibold">{card.word}</div>
            <div className="flex flex-wrap justify-center gap-2">
              {card.banned.map((b) => (
                <Chip key={b} tone="rose">{b}</Chip>
              ))}
            </div>
            <p className="text-sm text-slate-text">Que el equipo adivine la palabra sin decir los términos prohibidos.</p>
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => { setScore((s) => s + 1); next(); }}>¡Adivinaron!</Button>
              <Button variant="secondary" onClick={() => { setPassed((p) => p + 1); next(); }}>Pasar</Button>
            </div>
            <p className="text-[12px] text-slate-text">Pasadas: {passed}</p>
          </>
        ) : null}
      </div>
    </Frame>
  );
}

/* ---------- Jeopardy ---------- */

const POINT_STEPS = [100, 200, 300, 400, 500];

function JeopardyGame({ members, title }: { members: Member[]; title: string }) {
  const columns = useMemo(() => {
    const map = new Map<string, { q: string; a: string; explanation: string }[]>();
    for (const m of members) {
      const cat = str(m.data.categoria) || "General";
      const list = map.get(cat) ?? [];
      list.push({ q: str(m.data.enunciado), a: str(m.data.respuesta_correcta), explanation: str(m.data.explicacion) });
      map.set(cat, list.filter((x) => x.q && x.a));
    }
    return [...map.entries()].filter(([, list]) => list.length > 0).slice(0, 5);
  }, [members]);

  const teams = TEAM_PRESETS.slice(0, 2).map((t) => ({ id: t.id, name: t.name, color: t.color }));
  const [points, setPoints] = useState<Record<string, number>>({});
  const [used, setUsed] = useState<string[]>([]);
  const [open, setOpen] = useState<{ key: string; q: string; a: string; explanation: string; value: number } | null>(null);
  const [revealed, setRevealed] = useState(false);

  if (columns.length === 0) return <Empty>Agregá preguntas con categoría en el editor del juego.</Empty>;

  const choose = (col: number, row: number, cat: string, item: { q: string; a: string; explanation: string }) => {
    const key = `${col}-${row}`;
    if (used.includes(key)) return;
    setOpen({ key, ...item, value: POINT_STEPS[Math.min(row, POINT_STEPS.length - 1)] });
    setRevealed(false);
    void cat;
  };
  const award = (teamId: string | null) => {
    if (!open) return;
    if (teamId) setPoints((p) => ({ ...p, [teamId]: (p[teamId] ?? 0) + open.value }));
    setUsed((u) => [...u, open.key]);
    setOpen(null);
  };

  return (
    <Frame title={title} actions={teams.map((t) => <Chip key={t.id} tone="mist">{t.name}: {points[t.id] ?? 0}</Chip>)}>
      <div className="grid flex-1 gap-2" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
        {columns.map(([cat]) => (
          <div key={cat} className="grid place-items-center rounded-xl bg-tinta px-2 py-2 text-center text-[12px] font-semibold text-white">{cat}</div>
        ))}
        {POINT_STEPS.map((value, row) =>
          columns.map(([cat, list], col) => {
            const item = list[row];
            const key = `${col}-${row}`;
            if (!item) return <div key={key} />;
            const isUsed = used.includes(key);
            return (
              <button
                key={key}
                type="button"
                disabled={isUsed}
                onClick={() => choose(col, row, cat, item)}
                className={`h-16 rounded-xl font-display text-xl font-semibold transition ${isUsed ? "bg-mist text-silver" : "glass text-azul hover:-translate-y-0.5"}`}
              >
                {isUsed ? "" : value}
              </button>
            );
          }),
        )}
      </div>
      {open && (
        <div className="glass mt-2 space-y-3 rounded-2xl p-4">
          <div className="font-display text-lg font-semibold">{open.q}</div>
          {revealed ? (
            <div className="text-sm">
              <span className="font-semibold text-verde">Respuesta: </span>{open.a}
              {open.explanation && <p className="text-slate-text">{open.explanation}</p>}
            </div>
          ) : (
            <Button variant="soft" onClick={() => setRevealed(true)}>Mostrar respuesta</Button>
          )}
          {revealed && (
            <div className="flex flex-wrap gap-2">
              {teams.map((t) => (
                <Button key={t.id} variant="secondary" onClick={() => award(t.id)}>+{open.value} a {t.name}</Button>
              ))}
              <Button variant="ghost" onClick={() => award(null)}>Nadie</Button>
            </div>
          )}
        </div>
      )}
    </Frame>
  );
}
