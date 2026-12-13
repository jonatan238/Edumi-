import { useState } from "react";
import { useSessionView } from "../lib/session";
import { installPendingUpdate, postponeOffer, skipOffer, useUpdateOffer } from "../lib/updates";
import { Button, Chip } from "../ui";

/**
 * Aviso de actualización. No bloquea la pantalla y no aparece durante una clase con Modo clase:
 * espera a que termine la sesión. Instalar exige que la docente toque «Actualizar ahora».
 */
export default function UpdateOffer() {
  const offer = useUpdateOffer();
  const session = useSessionView();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showNotes, setShowNotes] = useState(false);

  if (!offer || session) return null;

  const install = async () => {
    setBusy(true);
    setError(null);
    try {
      await installPendingUpdate();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo instalar la actualización.");
      setBusy(false);
    }
  };

  const run = async (action: () => Promise<void>) => {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar tu elección.");
    }
  };

  return (
    <section
      role="dialog"
      aria-label={`Actualización disponible ${offer.version}`}
      className={`glass fixed bottom-4 right-4 z-[60] w-[min(26rem,calc(100vw-2rem))] space-y-3 rounded-2xl p-4 text-sm shadow-card ${
        offer.security ? "ring-2 ring-rosa-texto/60" : ""
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <strong className="font-display text-base">Hay una versión nueva: {offer.version}</strong>
        {offer.security && <Chip tone="rose">Seguridad</Chip>}
      </div>

      {offer.security && (
        <p className="text-rosa-texto">Incluye una corrección de seguridad. Conviene instalarla pronto.</p>
      )}

      <p className="text-slate-text">
        Edumi no se actualiza sola: vos decidís cuándo. Al instalar, la app se cierra y vuelve a abrirse.
      </p>

      {offer.notes && (
        <div>
          <button type="button" className="text-xs font-semibold text-azul-texto underline-offset-2 hover:underline" onClick={() => setShowNotes((v) => !v)} aria-expanded={showNotes}>
            {showNotes ? "Ocultar novedades" : "Ver novedades"}
          </button>
          {showNotes && <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-line text-xs text-slate-text">{offer.notes}</p>}
        </div>
      )}

      {error && <p role="alert" className="text-xs text-rosa-texto">{error}</p>}

      {busy ? (
        <p className="text-slate-text">Descargando e instalando… Edumi se va a reiniciar.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={install}>Actualizar ahora</Button>
          <Button variant="secondary" onClick={() => run(postponeOffer)}>Recordarme más tarde</Button>
          <Button variant="ghost" onClick={() => run(skipOffer)}>Omitir esta versión</Button>
        </div>
      )}
    </section>
  );
}
