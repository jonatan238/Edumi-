import { useState } from "react";
import { call } from "../../lib/backend";
import { errorText } from "../../lib/db";
import { confirmaBorrado, FRASE_BORRADO } from "../../domain/borrado";
import { Button, Modal, TextInput } from "../../ui";

/**
 * Borrado completo de los datos de la docente. Pide escribir la frase exacta.
 * El backend vuelve a verificarla y se niega si hay una clase en curso.
 */
export default function EraseCard({ onError }: { onError: (m: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setTyped("");
  };

  const erase = async () => {
    setBusy(true);
    onError(null);
    try {
      await call("erase_all_data", { confirmation: typed });
      window.location.reload();
    } catch (e) {
      onError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl bg-white/70 p-4 text-sm">
      <div className="section-label text-rosa-texto">Borrar todos los datos</div>
      <p className="text-slate-text">
        Borra todo lo que Edumi guarda en esta PC: cursos, alumnos, material, juegos, planificaciones, la Biblioteca, los respaldos y los registros de errores. No se puede deshacer.
      </p>
      <p className="text-xs text-slate-text">Antes, si querés conservar algo, creá un respaldo arriba o exportá tu material.</p>
      <Button variant="danger" onClick={() => setOpen(true)}>Borrar todos los datos…</Button>

      <Modal
        open={open}
        title="Borrar todos los datos"
        onClose={close}
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={busy}>Cancelar</Button>
            <Button variant="danger" onClick={erase} disabled={busy || !confirmaBorrado(typed)}>
              {busy ? "Borrando…" : "Borrar todo"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <p className="text-slate-text">Esta acción no se puede deshacer. Para confirmar, escribí <strong>{FRASE_BORRADO}</strong>.</p>
          <TextInput
            aria-label="Frase de confirmación"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={FRASE_BORRADO}
            autoComplete="off"
          />
        </div>
      </Modal>
    </div>
  );
}
