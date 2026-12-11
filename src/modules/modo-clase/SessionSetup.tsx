import { useEffect, useMemo, useState } from "react";
import { Clock, Play } from "lucide-react";
import { errorText } from "../../lib/db";
import { useLinks, useTable } from "../../lib/hooks";
import { parseJson } from "../../lib/format";
import { useSettings } from "../../lib/settings";
import { listMonitors, openProjector, startSession } from "../../lib/session";
import { timerSetup } from "../../domain/game-setup";
import { gameSetup, isPlayableKind } from "../../domain/games";
import { takePendingTeams, type HandoffTeam } from "../../lib/handoff";
import { TEAM_PRESETS } from "../../domain/trivia";
import type { MonitorInfo } from "../../domain/types";
import { Button, Card, Chip, ErrorNotice, Field, PageHeader, Select, TextInput, Toggle, Empty } from "../../ui";
import { LiveStrip } from "./LiveStrip";
import type { Row } from "../../lib/db";

interface Props {
  initialGameId: string | null;
  navigate: (to: string) => void;
}

/** Antes de empezar: elegir juego, equipos y tiempo. Sin sesión abierta. */
export function SessionSetup({ initialGameId, navigate }: Props) {
  const games = useTable("games");
  const items = useTable("items");
  const collectionLinks = useLinks("item_collections", "collection_id", "item_id");
  const settings = useSettings();

  const playable = useMemo(() => games.rows.filter((g) => isPlayableKind(String(g.game_type))), [games.rows]);
  const [fromRuleta, setFromRuleta] = useState<HandoffTeam[] | null>(null);
  useEffect(() => {
    setFromRuleta(takePendingTeams());
  }, []);
  const [gameId, setGameId] = useState<string | null>(initialGameId);
  const [teamIds, setTeamIds] = useState<string[]>(["rojo", "azul"]);
  const [minutes, setMinutes] = useState("0");
  const [openProjectorToo, setOpenProjectorToo] = useState(true);
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [timerMinutes, setTimerMinutes] = useState("5");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listMonitors().then(setMonitors).catch(() => setMonitors([]));
  }, []);

  useEffect(() => {
    if (!gameId && playable.length > 0) setGameId(playable[0].id);
  }, [gameId, playable]);

  const game: Row | undefined = playable.find((g) => g.id === gameId);
  const config = parseJson<{ timerSecs?: number }>(game?.config, {});

  useEffect(() => {
    if (game) setMinutes(String(Math.round((config.timerSecs ?? 0) / 60)));
    // Solo al cambiar de juego.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);

  const toggleTeam = (id: string) => {
    setTeamIds((current) => {
      if (current.includes(id)) return current.length > 1 ? current.filter((t) => t !== id) : current;
      return TEAM_PRESETS.map((t) => t.id).filter((t) => current.includes(t) || t === id);
    });
  };

  const start = async () => {
    if (!game) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const collectionId = game.collection_id as string | null;
      const itemIds = collectionId ? collectionLinks.get(collectionId) ?? new Set<string>() : new Set<string>();
      const candidates = items.rows.filter((r) => itemIds.has(r.id));
      const { setup, skipped } = gameSetup({
        kind: String(game.game_type) as "trivia",
        name: String(game.name),
        items: candidates.map((r) => ({ id: r.id, item_type: String(r.item_type), data: r.data })),
        teamIds,
        timerSecs: Math.max(0, Math.round(Number(minutes) * 60)),
      });
      if (fromRuleta && fromRuleta.length > 0) {
        setup.teams = fromRuleta.map((t, i) => ({ id: `ruleta-${i}`, name: t.name, color: t.color, points: 0 }));
      }
      if (setup.questions.length === 0) {
        throw new Error("Este juego no tiene preguntas jugables. Agregá preguntas con opciones incorrectas a su colección.");
      }
      await startSession(setup);
      if (openProjectorToo) {
        const monitor = Number(settings.values.projectorMonitor ?? "0") || 0;
        await openProjector(monitor);
      }
      if (skipped.length > 0) setInfo(`Se omitieron ${skipped.length} ítem(s) sin opciones incorrectas.`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const startTimer = async () => {
    setBusy(true);
    setError(null);
    try {
      const minutesValue = Number(timerMinutes);
      if (!Number.isFinite(minutesValue) || minutesValue <= 0) throw new Error("Indicá una cantidad de minutos mayor que cero.");
      await startSession(timerSetup(minutesValue));
      if (openProjectorToo) {
        const monitor = Number(settings.values.projectorMonitor ?? "0") || 0;
        await openProjector(monitor);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Modo clase"
        subtitle="Controlá la actividad desde esta pantalla. El alumnado ve solo lo que proyectás."
      />
      <LiveStrip
        active={false}
        title="Elegí una actividad para empezar"
        detail="Lo que proyectes aparece en el monitor del proyector."
        aside={<Chip tone={monitors.length > 0 ? "green" : "mist"}>{monitors.length > 0 ? "Proyector disponible" : "Sin monitores detectados"}</Chip>}
      />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <span className="section-label">Trivia</span>
            <Button variant="ghost" onClick={() => navigate("juegos")}>
              Ver juegos
            </Button>
          </div>
          {playable.length === 0 ? (
            <Empty>
              Todavía no hay trivias. Creá una en <button className="font-semibold text-azul-texto" onClick={() => navigate("juegos")}>Juegos</button>.
            </Empty>
          ) : (
            <div className="space-y-5">
              <Field label="Juego">
                <Select value={gameId ?? ""} onChange={(e) => setGameId(e.target.value)}>
                  {playable.map((g) => (
                    <option key={g.id} value={g.id}>
                      {String(g.name)}
                    </option>
                  ))}
                </Select>
              </Field>
              <div>
                <span className="section-label mb-2 block">Equipos</span>
                <div className="flex flex-wrap gap-2">
                  {TEAM_PRESETS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTeam(t.id)}
                      className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
                        teamIds.includes(t.id) ? "bg-sky-hint text-tinta" : "bg-white/80 text-slate-text"
                      }`}
                    >
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.color }} />
                      {t.name}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-text">Con un solo equipo, la trivia es individual.</p>
              </div>
              <Field label="Tiempo (min)" hint="0 = sin límite" className="max-w-[220px]">
                <TextInput type="number" min={0} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
              </Field>
              <div className="flex flex-wrap items-center gap-3">
                <Button className="h-12 px-6 text-[15px]" variant="primary" icon={<Play size={16} fill="currentColor" />} disabled={!game || busy} onClick={start}>
                  Iniciar trivia
                </Button>
                <label className="flex items-center gap-2 text-sm text-slate-text">
                  <Toggle checked={openProjectorToo} onChange={setOpenProjectorToo} label="Abrir el proyector al iniciar" />
                  Abrir el proyector al iniciar
                </label>
              </div>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <span className="section-label mb-4 flex items-center gap-2">
              <Clock size={14} /> Temporizador
            </span>
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Minutos" className="w-32">
                <TextInput type="number" min={1} value={timerMinutes} onChange={(e) => setTimerMinutes(e.target.value)} />
              </Field>
              <Button className="h-11 px-5 text-[15px]" variant="soft" disabled={busy} onClick={startTimer}>
                Iniciar temporizador
              </Button>
            </div>
          </Card>

          <Card>
            <span className="section-label mb-3 block">Proyector</span>
            {monitors.length === 0 ? (
              <p className="text-sm text-slate-text">No se detectaron monitores.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {monitors.map((m) => (
                  <li key={m.index} className="flex items-center justify-between rounded-2xl bg-white/70 px-4 py-2.5">
                    <span>{m.name}</span>
                    <span className="flex items-center gap-2 text-slate-text">
                      {m.width}×{m.height}
                      {m.primary && <Chip tone="blue">Principal</Chip>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-slate-text">El monitor del proyector se elige en Configuración.</p>
          </Card>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        <ErrorNotice message={error} />
        {info && <div className="rounded-2xl bg-sky-hint/50 px-4 py-3 text-sm text-tinta">{info}</div>}
      </div>
    </>
  );
}
