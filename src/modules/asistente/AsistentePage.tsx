import { useEffect, useRef, useState } from "react";
import { Check, Copy, Plus, Sparkles } from "lucide-react";
import { db, errorText, type Row } from "../../lib/db";
import { useRecordDraft, useTable } from "../../lib/hooks";
import { ia, leerMensajes, type MensajeIA, type UsoIA } from "../../lib/ia";
import { Button, Card, Empty, ErrorNotice, PageHeader, SaveBadge, TextArea, TextInput } from "../../ui";
import type { PageProps } from "../../shell/types";

const PRIVACY = [
  "Solo se envía el texto que seleccionás y tu instrucción",
  "Los nombres de alumnos nunca se envían",
  "Ningún cambio se aplica sin tu confirmación",
  "No hay claves en la app: el servicio las guarda en Cloudflare",
];

/** Asistente IA: cada consulta se guarda sola en una conversación. */
export default function AsistentePage(_props: PageProps) {
  const conversations = useTable("ai_conversations");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selected = conversations.rows.find((c) => c.id === selectedId) ?? conversations.rows[0];

  const create = async () => {
    try {
      const row = await db.create("ai_conversations", { title: "Conversación nueva", messages: "[]" });
      setSelectedId(row.id);
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <>
      <PageHeader
        title="Asistente IA"
        subtitle="Trabaja sobre tu contenido · nada se aplica sin tu confirmación."
        actions={
          <Button variant="primary" icon={<Plus size={16} />} onClick={create}>
            Nueva conversación
          </Button>
        }
      />
      <ErrorNotice message={error} />

      <div className="mt-4 grid gap-6 xl:grid-cols-[260px_1fr_300px]">
        <Card className="space-y-2 p-4">
          <div className="section-label px-2 pb-2">Conversaciones</div>
          {conversations.rows.length === 0 && <Empty>Todavía no hay conversaciones. Se crean solas al generar algo.</Empty>}
          {conversations.rows.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className={`w-full truncate rounded-2xl px-3 py-2.5 text-left text-sm ${c.id === selected?.id ? "bg-sky-hint font-semibold" : "hover:bg-white/70"}`}
            >
              {String(c.title)}
            </button>
          ))}
        </Card>

        <Card className="flex min-h-[520px] flex-col">
          {selected && <ConversationHeader key={selected.id} conversation={selected} />}
          <Mensajes conversacion={selected} />
          <Generador conversacion={selected} onError={setError} />
        </Card>

        <div className="space-y-6">
          <Uso />
          <Consentimiento />
          <Card className="space-y-4">
            <div className="section-label">Privacidad y control</div>
            <ul className="space-y-3">
              {PRIVACY.map((p) => (
                <li key={p} className="flex items-start gap-2 text-sm">
                  <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded bg-azul text-white">
                    <Check size={11} strokeWidth={3} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

/** Botón de copiar. Copia el texto al portapapeles y avisa que se copió. */
export function BotonCopiar({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    await navigator.clipboard.writeText(texto);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1500);
  };
  return (
    <button
      type="button"
      onClick={copiar}
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-azul-texto hover:bg-sky-hint"
    >
      {copiado ? <Check size={13} /> : <Copy size={13} />}
      {copiado ? "Copiado" : "Copiar"}
    </button>
  );
}

function Mensajes({ conversacion }: { conversacion: Row | undefined }) {
  const ref = useRef<HTMLDivElement>(null);
  const mensajes = conversacion ? leerMensajes(conversacion.messages) : [];
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [mensajes.length]);

  if (!conversacion) return <Empty>Creá una conversación o generá algo para empezar.</Empty>;
  if (mensajes.length === 0) return <Empty>Esta conversación está vacía. Escribí abajo lo que necesitás.</Empty>;
  return (
    <div ref={ref} className="mt-4 flex max-h-[60vh] min-h-[240px] flex-col gap-4 overflow-y-auto pr-1">
      {mensajes.map((m, i) => (
        <Burbuja key={i} mensaje={m} />
      ))}
    </div>
  );
}

function Burbuja({ mensaje }: { mensaje: MensajeIA }) {
  if (mensaje.rol === "usuario") {
    return (
      <div className="ml-auto max-w-[85%] rounded-2xl bg-sky-hint/70 px-4 py-3">
        <div className="text-xs font-semibold text-azul-texto">{mensaje.instruccion}</div>
        <div className="mt-1 whitespace-pre-wrap text-xs text-slate-text select-text">{mensaje.texto}</div>
      </div>
    );
  }
  return (
    <div className="mr-auto max-w-[90%] space-y-2 rounded-2xl bg-white/85 px-4 py-3">
      <div className="whitespace-pre-wrap text-sm leading-relaxed text-tinta select-text">{mensaje.texto}</div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-text">Revisalo antes de usarlo · {mensaje.modelo}</span>
        <BotonCopiar texto={mensaje.texto} />
      </div>
    </div>
  );
}

/** Texto seleccionado + instrucción. Cada resultado se guarda en la conversación activa (o en una nueva). */
function Generador({ conversacion, onError }: { conversacion: Row | undefined; onError: (m: string | null) => void }) {
  const [texto, setTexto] = useState("");
  const [instruccion, setInstruccion] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const generar = async () => {
    setOcupado(true);
    onError(null);
    try {
      const respuesta = await ia.generate(texto, instruccion);
      const ahora = new Date().toISOString();
      const nuevos: MensajeIA[] = [
        { rol: "usuario", instruccion, texto, fecha: ahora },
        { rol: "asistente", texto: respuesta.texto, modelo: respuesta.modelo, fecha: ahora },
      ];
      if (conversacion) {
        const anteriores = leerMensajes(conversacion.messages);
        await db.update("ai_conversations", String(conversacion.id), { messages: JSON.stringify([...anteriores, ...nuevos]) });
      } else {
        await db.create("ai_conversations", {
          title: instruccion.trim().slice(0, 48),
          messages: JSON.stringify(nuevos),
        });
      }
      setInstruccion("");
      window.dispatchEvent(new Event("edumi:ia-uso"));
    } catch (e) {
      onError(errorText(e));
      window.dispatchEvent(new Event("edumi:ia-uso"));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="mt-4 space-y-3">
      <TextArea
        aria-label="Texto seleccionado"
        placeholder="Pegá o escribí el texto que querés trabajar (máximo 6000 caracteres)…"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={4}
      />
      <div className="flex gap-2">
        <TextInput
          aria-label="Instrucción"
          placeholder="Ej.: hacé 5 preguntas de opción múltiple sobre este texto"
          value={instruccion}
          onChange={(e) => setInstruccion(e.target.value)}
        />
        <Button variant="primary" icon={<Sparkles size={14} />} onClick={generar} disabled={ocupado || !texto.trim() || !instruccion.trim()}>
          {ocupado ? "Generando…" : "Generar"}
        </Button>
      </div>
    </div>
  );
}

/** Cuántos pedidos quedan hoy. Se actualiza después de cada consulta. */
function Uso() {
  const [uso, setUso] = useState<UsoIA | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = () =>
    ia
      .usage()
      .then((u) => {
        setUso(u);
        setError(null);
      })
      .catch((e) => setError(errorText(e)));

  useEffect(() => {
    cargar();
    window.addEventListener("edumi:ia-uso", cargar);
    return () => window.removeEventListener("edumi:ia-uso", cargar);
  }, []);

  const porcentaje = uso ? Math.min(100, Math.round((uso.usados / uso.limite) * 100)) : 0;
  const cerca = uso !== null && uso.usados >= uso.limite * 0.8;
  return (
    <Card className="space-y-3">
      <div className="section-label">Uso de hoy</div>
      <ErrorNotice message={error} />
      {uso && (
        <>
          <div className="font-display text-2xl font-semibold">
            {uso.usados} <span className="text-base font-normal text-slate-text">de {uso.limite} pedidos</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-mist">
            <div className={`h-full ${cerca ? "bg-naranja" : "bg-violeta"}`} style={{ width: `${porcentaje}%` }} />
          </div>
          <p className="text-xs text-slate-text">
            {uso.usados >= uso.limite
              ? "Llegaste al límite de hoy. Se reinicia mañana."
              : `Te quedan ${uso.limite - uso.usados} pedidos hoy. Se reinicia a medianoche (UTC).`}
          </p>
        </>
      )}
    </Card>
  );
}

/** Autorización única para enviar el texto seleccionado al asistente de Edumi. */
function Consentimiento() {
  const [autorizado, setAutorizado] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ia.status()
      .then((e) => setAutorizado(e.autorizado))
      .catch((e) => setError(errorText(e)));
  }, []);

  const cambiar = async (valor: boolean) => {
    setError(null);
    try {
      await ia.setConsent(valor);
      setAutorizado(valor);
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <Card className="space-y-3">
      <div className="section-label">Envío de contenido</div>
      <ErrorNotice message={error} />
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={autorizado === true}
          disabled={autorizado === null}
          onChange={(e) => cambiar(e.target.checked)}
          className="mt-0.5"
        />
        <span>Autorizo que el texto que seleccione se envíe al asistente de IA de Edumi para generar contenido.</span>
      </label>
      <p className="text-xs text-slate-text">
        El asistente usa un servicio de Google (Gemini). Lo que envíes puede quedar sujeto a sus condiciones para el uso gratuito.
      </p>
    </Card>
  );
}

function ConversationHeader({ conversation }: { conversation: Row }) {
  const { draft, set, status, error } = useRecordDraft("ai_conversations", conversation);
  const d = draft ?? conversation;
  return (
    <div className="flex items-center justify-between gap-3">
      <TextInput
        aria-label="Título de la conversación"
        value={String(d.title ?? "")}
        onChange={(e) => set("title", e.target.value)}
        className="!h-auto border-transparent bg-transparent px-0 font-display text-lg font-semibold shadow-none focus:!ring-0"
      />
      <div className="flex items-center gap-2">
        <SaveBadge status={status} error={error} />
      </div>
    </div>
  );
}
