import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { RotateCcw, Shuffle } from "lucide-react";
import { Button, Chip, Empty } from "../../ui";
import { TEAM_PRESETS, shuffle } from "../../domain/trivia";
import { GameThemeContext, themeOf, useGameTheme } from "./gameTheme";
import { GameScene, Mascot } from "./scenes";
import "./games.css";

export interface Member {
  id: string;
  data: Record<string, unknown>;
}

const str = (v: unknown) => String(v ?? "").trim();
const pick = <T,>(list: T[]): T | null => (list.length ? list[Math.floor(Math.random() * list.length)] : null);

/** Juegos que se juegan en la pantalla del docente (Memory, Ahorcado, Ordenar, Taboo, Jeopardy). */
export function GameRunner({ kind, members, title }: { kind: string; members: Member[]; title: string }) {
  return (
    <GameThemeContext.Provider value={themeOf(kind)}>
      <GameScreen kind={kind} members={members} title={title} />
    </GameThemeContext.Provider>
  );
}

function GameScreen({ kind, members, title }: { kind: string; members: Member[]; title: string }) {
  if (kind === "memory") return <MemoryGame members={members} title={title} />;
  if (kind === "ahorcado") return <HangmanGame members={members} title={title} />;
  if (kind === "ordenar_oraciones") return <SentenceGame members={members} title={title} />;
  if (kind === "taboo") return <TabooGame members={members} title={title} />;
  if (kind === "jeopardy") return <JeopardyGame members={members} title={title} />;
  if (kind === "unir") return <UnirGame members={members} title={title} />;
  return <Empty>Este tipo de juego todavía no tiene una pantalla de juego.</Empty>;
}

/** Marco de cada juego: escenario animado arriba, con la mascota y el título, y el área de juego debajo. */
function Frame({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  const theme = useGameTheme();
  return (
    <section
      className="game-surface flex min-h-[520px] w-full min-w-0 flex-col overflow-hidden rounded-[22px] border border-white/90 shadow-[0_18px_40px_-28px_rgba(30,41,59,0.35)]"
      style={{ background: `linear-gradient(150deg, ${theme.pastel}, #ffffff 90%)` }}
    >
      <header className="relative flex min-h-36 flex-wrap items-end justify-between gap-3 overflow-hidden px-5 pb-3 pt-4">
        <GameScene scene={theme.scene} />
        <div className="relative flex min-w-0 items-center gap-2 rounded-full bg-white/90 py-1 pl-1 pr-4 shadow-sm">
          <Mascot color={theme.solid} className="h-10 w-10 shrink-0" />
          <span className="kids-title truncate text-lg" style={{ color: theme.ink }}>{title}</span>
        </div>
        <div className="relative flex flex-wrap justify-end gap-2">{actions}</div>
      </header>
      <div className="mx-auto flex w-full max-w-[1100px] min-w-0 flex-1 flex-col gap-4 p-6">{children}</div>
    </section>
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
  const theme = useGameTheme();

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
      <div className="grid flex-1 grid-cols-4 content-center gap-4">
        {cards.map((c, i) => {
          const isOpen = flipped.includes(i) || matched.includes(c.pair);
          const isMatched = matched.includes(c.pair);
          return (
            <div
              key={i}
              className="mem-cell"
              style={{ "--flip-solid": theme.solid, "--flip-pastel": theme.pastel, "--flip-ink": theme.ink } as CSSProperties}
            >
              <div className={`mem-card ${isOpen ? "is-open" : ""}`}>
                <div className="mem-face mem-back" />
                <div className={`mem-face mem-front ${isMatched ? "is-matched" : ""}`}>{c.text}</div>
              </div>
              <button
                type="button"
                className="mem-hit"
                disabled={isOpen || flipped.length === 2}
                onClick={() => setFlipped((f) => [...f, i])}
                aria-label={isOpen ? c.text : "Carta boca abajo"}
              />
            </div>
          );
        })}
      </div>
      {done && <p className="text-center font-display text-lg font-semibold text-verde-texto">¡Terminaron en {moves} jugadas!</p>}
    </Frame>
  );
}

/* ---------- Unir con flechas ---------- */

interface Point { x: number; y: number }

/** Dos columnas desordenadas: se toca un elemento de cada lado. Si es el par correcto, se traza la línea. */
function UnirGame({ members, title }: { members: Member[]; title: string }) {
  const pairs = useMemo(
    () => members.map((m) => ({ a: str(m.data.elemento_a), b: str(m.data.elemento_b) })).filter((p) => p.a && p.b).slice(0, 8),
    [members],
  );
  const [seed, setSeed] = useState(0);
  const leftOrder = useMemo(() => shuffle(pairs.map((_, i) => i), Math.random), [pairs, seed]);
  const rightOrder = useMemo(() => shuffle(pairs.map((_, i) => i), Math.random), [pairs, seed]);
  const [selL, setSelL] = useState<number | null>(null);
  const [selR, setSelR] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [wrong, setWrong] = useState<{ p: number; q: number } | null>(null);
  const [errors, setErrors] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const leftRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const rightRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const [anchors, setAnchors] = useState<{ w: number; h: number; left: Record<number, Point>; right: Record<number, Point> }>({ w: 0, h: 0, left: {}, right: {} });

  useEffect(() => {
    setMatched([]);
    setSelL(null);
    setSelR(null);
    setErrors(0);
    setWrong(null);
  }, [seed, pairs]);

  useEffect(() => {
    if (!wrong) return;
    const t = window.setTimeout(() => setWrong(null), 800);
    return () => window.clearTimeout(t);
  }, [wrong]);

  /* Mide dónde están los botones para trazar las líneas sobre el tablero. */
  useLayoutEffect(() => {
    const measure = () => {
      const board = boardRef.current;
      if (!board) return;
      const base = board.getBoundingClientRect();
      const left: Record<number, Point> = {};
      const right: Record<number, Point> = {};
      pairs.forEach((_, p) => {
        const l = leftRefs.current.get(p)?.getBoundingClientRect();
        const r = rightRefs.current.get(p)?.getBoundingClientRect();
        if (l) left[p] = { x: l.right - base.left, y: l.top + l.height / 2 - base.top };
        if (r) right[p] = { x: r.left - base.left, y: r.top + r.height / 2 - base.top };
      });
      setAnchors({ w: base.width, h: base.height, left, right });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [pairs, seed]);

  const judge = (p: number, q: number) => {
    setSelL(null);
    setSelR(null);
    if (p === q) setMatched((list) => [...list, p]);
    else {
      setErrors((e) => e + 1);
      setWrong({ p, q });
    }
  };

  const tapLeft = (p: number) => {
    if (matched.includes(p) || wrong) return;
    setSelL(p);
    if (selR !== null) judge(p, selR);
  };

  const tapRight = (q: number) => {
    if (matched.includes(q) || wrong) return;
    setSelR(q);
    if (selL !== null) judge(selL, q);
  };

  if (pairs.length < 2) return <Empty>Necesitás al menos 2 pares. Agregalos en el editor del juego.</Empty>;
  const done = matched.length === pairs.length;
  const reset = () => setSeed((s) => s + 1);

  const line = (from: Point | undefined, to: Point | undefined) => (from && to ? { x1: from.x, y1: from.y, x2: to.x, y2: to.y } : null);

  return (
    <Frame title={title} actions={<Button variant="secondary" icon={<Shuffle size={13} />} onClick={reset}>Mezclar</Button>}>
      <div className="flex flex-wrap gap-2">
        <Chip tone="blue">Unidos {matched.length} de {pairs.length}</Chip>
        <Chip tone="mist">Errores {errors}</Chip>
      </div>
      <p className="text-xs text-slate-text">Tocá un elemento de la izquierda y después su par de la derecha. Si acertás, se traza la línea.</p>
      <div ref={boardRef} className="relative grid grid-cols-2 gap-x-20 gap-y-2">
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          {matched.map((p) => {
            const seg = line(anchors.left[p], anchors.right[p]);
            return seg ? <line key={`ok${p}`} {...seg} stroke="#10b981" strokeWidth="3" strokeLinecap="round" /> : null;
          })}
          {wrong &&
            (() => {
              const seg = line(anchors.left[wrong.p], anchors.right[wrong.q]);
              return seg ? <line {...seg} stroke="#f43f5e" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 6" /> : null;
            })()}
        </svg>
        <div className="flex flex-col gap-2">
          {leftOrder.map((p) => {
            const isMatched = matched.includes(p);
            const isSel = selL === p;
            return (
              <button
                key={`L${p}`}
                type="button"
                ref={(el) => {
                  if (el) leftRefs.current.set(p, el);
                  else leftRefs.current.delete(p);
                }}
                disabled={isMatched}
                onClick={() => tapLeft(p)}
                className={`rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition-colors ${
                  isMatched ? "border-verde/40 bg-verde/15 text-verde-texto" : isSel ? "border-violeta bg-white text-tinta ring-2 ring-violeta/40" : "border-white/90 bg-white/90 text-tinta hover:bg-white"
                }`}
              >
                {pairs[p].a}
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-2">
          {rightOrder.map((q) => {
            const isMatched = matched.includes(q);
            const isSel = selR === q;
            return (
              <button
                key={`R${q}`}
                type="button"
                ref={(el) => {
                  if (el) rightRefs.current.set(q, el);
                  else rightRefs.current.delete(q);
                }}
                disabled={isMatched}
                onClick={() => tapRight(q)}
                className={`rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition-colors ${
                  isMatched ? "border-verde/40 bg-verde/15 text-verde-texto" : isSel ? "border-violeta bg-white text-tinta ring-2 ring-violeta/40" : "border-white/90 bg-white/90 text-tinta hover:bg-white"
                }`}
              >
                {pairs[q].b}
              </button>
            );
          })}
        </div>
      </div>
      {done && (
        <p className="text-center font-display text-lg font-semibold text-verde-texto">¡Unieron todos los pares con {errors} {errors === 1 ? "error" : "errores"}!</p>
      )}
    </Frame>
  );
}

/* ---------- Ahorcado ---------- */

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const MAX_LIVES = 6;

function HangmanGame({ members, title }: { members: Member[]; title: string }) {
  const theme = useGameTheme();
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
      <div className="grid flex-1 items-center gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex items-center justify-center rounded-[26px] bg-white/60 p-4 shadow-[0_14px_30px_-22px_rgba(30,41,59,0.45)]">
          <HangmanFigure wrong={wrong.length} lost={lost} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-wrap justify-center gap-1.5 lg:justify-start" style={{ color: theme.ink }}>
            {current.word.split("").map((l, i) => (
              <span
                key={i}
                className={`hang-slot ${guessed.includes(l) ? "is-found" : lost ? "is-lost" : ""}`}
                style={{ "--slot": theme.solid } as CSSProperties}
              >
                {guessed.includes(l) || lost ? l : ""}
              </span>
            ))}
          </div>
          <div className="text-center text-sm font-semibold text-slate-text lg:text-left">
            Letras erradas: {wrong.join(" ") || "ninguna"}
          </div>
          {won && <p className="text-center font-display text-lg font-semibold text-verde-texto lg:text-left">¡Muy bien!</p>}
          {lost && <p className="text-center font-display text-lg font-semibold text-rosa-texto lg:text-left">Era {current.word}</p>}
          <div className="grid grid-cols-7 gap-2.5 sm:grid-cols-9" style={{ "--key": theme.solid } as CSSProperties}>
            {LETTERS.map((l) => {
              const used = guessed.includes(l);
              const hit = used && current.word.includes(l);
              return (
                <button
                  key={l}
                  type="button"
                  disabled={used || won || lost}
                  onClick={() => guess(l)}
                  className={`hang-key ${hit ? "is-hit" : used ? "is-miss" : ""}`}
                >
                  {l}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Frame>
  );
}

/**
 * Personaje del ahorcado: cada error suma una pieza (cabeza, cuerpo, brazos, piernas).
 * La soga se mece, la cabeza se mueve y los brazos se sacuden mientras sigue vivo.
 */
function HangmanFigure({ wrong, lost }: { wrong: number; lost: boolean }) {
  const theme = useGameTheme();
  const has = (n: number) => wrong >= n;
  const figure = { stroke: theme.solid, strokeWidth: 7, strokeLinecap: "round" as const, fill: "none" };
  return (
    <svg viewBox="0 0 220 240" className="h-auto w-full max-w-[280px]" role="img" aria-label={`Ahorcado: ${wrong} de ${MAX_LIVES} errores`}>
      <g stroke={theme.ink} strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.8}>
        <line x1="20" y1="226" x2="150" y2="226" />
        <line x1="60" y1="226" x2="60" y2="20" />
        <line x1="60" y1="20" x2="150" y2="20" />
      </g>
      <g className={lost ? undefined : "hang-sway"}>
        <line x1="150" y1="20" x2="150" y2="50" stroke={theme.ink} strokeWidth={3} strokeLinecap="round" />
        {has(1) && (
          <g className="hang-head">
            <circle className="hang-part" cx="150" cy="72" r="20" pathLength={1} {...figure} />
            {lost ? (
              <g stroke={theme.ink} strokeWidth={3} strokeLinecap="round">
                <line x1="141" y1="63" x2="149" y2="71" />
                <line x1="149" y1="63" x2="141" y2="71" />
                <line x1="151" y1="63" x2="159" y2="71" />
                <line x1="159" y1="63" x2="151" y2="71" />
                <path d="M141 84 Q150 78 159 84" />
              </g>
            ) : (
              <g fill={theme.ink}>
                <circle cx="144" cy="68" r="2.5" />
                <circle cx="156" cy="68" r="2.5" />
              </g>
            )}
          </g>
        )}
        {has(2) && <line className="hang-part" x1="150" y1="92" x2="150" y2="150" pathLength={1} {...figure} />}
        {has(3) && (
          <g className="hang-arm">
            <line className="hang-part" x1="150" y1="108" x2="126" y2="132" pathLength={1} {...figure} />
          </g>
        )}
        {has(4) && (
          <g className="hang-arm hang-arm--right">
            <line className="hang-part" x1="150" y1="108" x2="174" y2="132" pathLength={1} {...figure} />
          </g>
        )}
        {has(5) && <line className="hang-part" x1="150" y1="150" x2="128" y2="194" pathLength={1} {...figure} />}
        {has(6) && <line className="hang-part" x1="150" y1="150" x2="172" y2="194" pathLength={1} {...figure} />}
      </g>
    </svg>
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
        {result === "ok" && <p className="font-display text-lg font-semibold text-verde-texto">¡Correcto!</p>}
        {result === "no" && <p className="font-semibold text-rosa-texto">Todavía no está en orden. Probá de nuevo.</p>}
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
            <p className="text-xs text-slate-text">Pasadas: {passed}</p>
          </>
        ) : null}
      </div>
    </Frame>
  );
}

/* ---------- Jeopardy ---------- */

const POINT_STEPS = [100, 200, 300, 400, 500];

function JeopardyGame({ members, title }: { members: Member[]; title: string }) {
  const theme = useGameTheme();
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
          <div key={cat} className="grid place-items-center rounded-xl bg-tinta px-2 py-3 text-center text-base font-semibold text-white">{cat}</div>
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
                className={`h-20 rounded-xl font-display text-3xl font-semibold transition ${isUsed ? "border-2 border-dashed border-silver bg-white/60 text-slate-text" : "text-white hover:-translate-y-0.5"}`}
                style={isUsed ? undefined : { background: theme.solid, boxShadow: "0 5px 0 rgba(15, 23, 42, 0.25)" }}
              >
                {isUsed ? "" : value}
              </button>
            );
          }),
        )}
      </div>
      {open && (
        <div className="mt-2 space-y-3 rounded-2xl border-2 bg-white p-5 shadow-md" style={{ borderColor: theme.solid }}>
          <div className="font-display text-2xl font-semibold" style={{ color: theme.ink }}>{open.q}</div>
          {revealed ? (
            <div className="text-lg">
              <span className="font-semibold text-verde-texto">Respuesta: </span>{open.a}
              {open.explanation && <p className="text-base text-slate-text">{open.explanation}</p>}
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
