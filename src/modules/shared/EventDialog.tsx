import { useEffect, useState } from "react";
import { db, errorText, type Row } from "../../lib/db";
import { fromLocalInput, toLocalInput } from "../../lib/format";
import { Button, ConfirmDialog, ErrorNotice, Field, Modal, Select, TextArea, TextInput } from "../../ui";

export const EVENT_CATEGORIES: { id: string; label: string }[] = [
  { id: "clase", label: "Clase" },
  { id: "actividad", label: "Actividad docente" },
  { id: "materia", label: "Materia" },
  { id: "entrega", label: "Entrega" },
  { id: "examen", label: "Examen" },
  { id: "personal", label: "Personal" },
];

interface Props {
  open: boolean;
  onClose: () => void;
  event?: Row | null;
  courses: Row[];
  defaultStart?: Date;
  defaultCategory?: string;
}

/** Crear o editar un evento del calendario compartido (sección 5.3). */
export function EventDialog({ open, onClose, event, courses, defaultStart, defaultCategory = "clase" }: Props) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(defaultCategory);
  const [starts, setStarts] = useState("");
  const [courseId, setCourseId] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (event) {
      setTitle(String(event.title ?? ""));
      setCategory(String(event.category ?? "clase"));
      setStarts(toLocalInput(event.starts_at as string));
      setCourseId(String(event.course_id ?? ""));
      setNotes(String(event.notes ?? ""));
    } else {
      const base = defaultStart ?? new Date();
      setTitle("");
      setCategory(defaultCategory);
      setStarts(toLocalInput(base.toISOString()));
      setCourseId("");
      setNotes("");
    }
  }, [open, event, defaultStart, defaultCategory]);

  const save = async () => {
    setError(null);
    const payload = {
      title: title.trim(),
      category,
      starts_at: fromLocalInput(starts),
      course_id: courseId || null,
      notes,
    };
    if (!payload.starts_at) {
      setError("Indicá la fecha y la hora del evento.");
      return;
    }
    try {
      if (event) await db.update("calendar_events", event.id, payload);
      else await db.create("calendar_events", payload);
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const remove = async () => {
    if (!event) return;
    try {
      await db.trash("calendar_events", event.id);
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
    setConfirmDelete(false);
  };

  return (
    <>
      <Modal
        open={open}
        title={event ? "Editar evento" : "Nuevo evento"}
        onClose={onClose}
        footer={
          <>
            {event && (
              <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                Mover a la papelera
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={save}>
              Guardar
            </Button>
          </>
        }
      >
        <Field label="Título">
          <TextInput autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: 3° B · Present Perfect" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Categoría">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {EVENT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Inicio">
            <TextInput type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} />
          </Field>
        </div>
        <Field label="Curso">
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Sin curso</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {String(c.name)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Notas">
          <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <ErrorNotice message={error} />
      </Modal>
      <ConfirmDialog
        open={confirmDelete}
        title="Mover a la papelera"
        message="El evento se mueve a la papelera y puede restaurarse desde Configuración."
        confirmLabel="Mover a la papelera"
        danger
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
