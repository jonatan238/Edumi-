import { useEffect, useState } from "react";
import { Check, Plus, Sparkles } from "lucide-react";
import { db, errorText } from "../../lib/db";
import { useRecordDraft, useTable } from "../../lib/hooks";
import { ia, type EstadoProveedor, type RespuestaIA } from "../../lib/ia";
import { Button, Card, Empty, ErrorNotice, PageHeader, SaveBadge, TextArea, TextInput } from "../../ui";
import type { PageProps } from "../../shell/types";
import type { Row } from "../../lib/db";

const PRIVACY = [
  "Solo se envía el texto que seleccionás y tu instrucción",
  "Los nombres de alumnos nunca se envían",
  "Ningún cambio se aplica sin tu confirmación",
  "Las claves se guardan en el Administrador de credenciales de Windows",
];

/** Asistente IA: conversaciones, proveedores con respaldo y generación sobre el texto seleccionado. */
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

      <div className="mt-4 grid gap-6 xl:grid-cols-[260px_1fr_320px]">
        <Card className="space-y-2 p-4">
          <div className="section-label px-2 pb-2">Conversaciones</div>
          {conversations.rows.length === 0 && <Empty>Todavía no hay conversaciones.</Empty>}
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
          {selected ? <ConversationHeader key={selected.id} conversation={selected} /> : <Empty>Creá una conversación para empezar.</Empty>}
          <Generador />
        </Card>

        <div className="space-y-6">
          <Proveedores />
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

/** Texto seleccionado + instrucción. El resultado se muestra; nada se guarda ni se aplica solo. */
function Generador() {
  const [texto, setTexto] = useState("");
  const [instruccion, setInstruccion] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState<RespuestaIA | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generar = async () => {
    setOcupado(true);
    setError(null);
    setResultado(null);
    try {
      setResultado(await ia.generate(texto, instruccion));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="mt-6 flex flex-1 flex-col gap-3">
      <TextArea
        aria-label="Texto seleccionado"
        placeholder="Pegá o escribí el texto que querés trabajar (máximo 6000 caracteres)…"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={5}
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
      <ErrorNotice message={error} />
      {resultado && (
        <div className="rounded-2xl bg-white/80 p-4">
          <div className="whitespace-pre-wrap text-sm text-tinta">{resultado.texto}</div>
          <div className="mt-3 text-xs text-slate-text">
            Generado con {resultado.proveedor}. Revisalo antes de usarlo.
          </div>
        </div>
      )}
    </div>
  );
}

/** Claves y autorizaciones por proveedor. La clave se escribe una vez y no se vuelve a mostrar. */
function Proveedores() {
  const [estados, setEstados] = useState<EstadoProveedor[]>([]);
  const [error, setError] = useState<string | null>(null);

  const cargar = async () => setEstados(await ia.status());

  useEffect(() => {
    cargar().catch((e) => setError(errorText(e)));
  }, []);

  const accion = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
      await cargar();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <Card className="space-y-4">
      <div className="section-label">Proveedores gratuitos</div>
      <p className="text-xs text-slate-text">Se prueban en orden. Si uno se queda sin cuota, pasa al siguiente.</p>
      <ErrorNotice message={error} />
      {estados.map((p) => (
        <ProveedorFila key={p.id} estado={p} onAccion={accion} />
      ))}
    </Card>
  );
}

function ProveedorFila({ estado, onAccion }: { estado: EstadoProveedor; onAccion: (fn: () => Promise<void>) => Promise<void> }) {
  const [clave, setClave] = useState("");
  return (
    <div className="space-y-2 rounded-2xl bg-white/70 p-3">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-sm">{estado.nombre}</span>
        <span className="text-xs text-slate-text">{estado.tieneClave ? "Clave guardada" : "Sin clave"}</span>
      </div>
      <label className="flex items-start gap-2 text-xs">
        <input
          type="checkbox"
          checked={estado.autorizado}
          onChange={(e) => onAccion(() => ia.setConsent(estado.id, e.target.checked))}
          className="mt-0.5"
        />
        <span>Autorizo enviar a {estado.nombre} el texto que seleccione.</span>
      </label>
      <div className="flex gap-2">
        <TextInput
          type="password"
          autoComplete="off"
          aria-label={`Clave de ${estado.nombre}`}
          placeholder={estado.tieneClave ? "Reemplazar clave…" : "Pegá tu clave…"}
          value={clave}
          onChange={(e) => setClave(e.target.value)}
        />
        <Button
          onClick={() =>
            onAccion(async () => {
              await ia.setKey(estado.id, clave);
              setClave("");
            })
          }
          disabled={!clave.trim()}
        >
          Guardar
        </Button>
      </div>
      {estado.tieneClave && (
        <button type="button" className="text-xs text-rosa-texto underline" onClick={() => onAccion(() => ia.clearKey(estado.id))}>
          Quitar clave
        </button>
      )}
    </div>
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
