import { useState } from "react";
import { Check, Plus, Sparkles } from "lucide-react";
import { db, errorText } from "../../lib/db";
import { useRecordDraft, useTable } from "../../lib/hooks";
import { Button, Card, ComingSoon, Empty, ErrorNotice, PageHeader, SaveBadge, TextInput } from "../../ui";
import type { PageProps } from "../../shell/types";
import type { Row } from "../../lib/db";

const PRIVACY = [
  "Solo se envía el contenido que seleccionás",
  "Los nombres de alumnos nunca se envían",
  "Ningún cambio se aplica sin tu confirmación",
  "La clave se guarda en Windows (capa 2)",
];

/** Asistente IA: pantalla y conversaciones. La conexión al proveedor llega en la capa 2 (sección 8). */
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
        subtitle="Trabaja sobre tu contenido · nada se aplica sin tu confirmación. Todavía no tiene un proveedor de IA conectado."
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
          {selected ? (
            <ConversationHeader key={selected.id} conversation={selected} />
          ) : (
            <Empty>Creá una conversación para empezar.</Empty>
          )}
          <div className="mt-auto flex flex-col items-center gap-3 pt-10 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-violeta/15 text-violeta-texto">
              <Sparkles size={24} />
            </span>
            <p className="max-w-md text-sm text-slate-text">
              El asistente se conecta a un proveedor de IA en la capa 2. Antes, configurá el proveedor en Configuración.
            </p>
            <ComingSoon />
          </div>
          <div className="mt-6 flex gap-2">
            <TextInput disabled placeholder="Pedí un cambio sobre el contenido seleccionado…" />
            <Button variant="primary" disabled>
              Enviar
            </Button>
          </div>
        </Card>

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
          <div className="pt-2">
            <div className="section-label mb-2">Uso del mes</div>
            <div className="font-display text-2xl font-semibold">0 solicitudes</div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-mist">
              <div className="h-full w-0 bg-violeta" />
            </div>
          </div>
        </Card>
      </div>
    </>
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
