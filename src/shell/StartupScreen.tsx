/*
 * From Uiverse.io by aaronross1 - https://uiverse.io/aaronross1/wicked-rat-49
 * MIT License, Copyright (c) mobinkakei, mobinkakei (Mobeen), aaronross1
 */
import { useEffect, useState, type ReactNode } from "react";
import edumiLogo from "../assets/edumi-logo.png";
import { db } from "../lib/db";
import { updateOnLaunch } from "../lib/updates";
import "./StartupScreen.css";

/** Tiempo mínimo en pantalla: evita que la carga parpadee cuando la base responde al instante. */
const MIN_SHOW_MS = 800;

/** Muestra la pantalla de carga hasta que la base responde, y luego la app. Dentro de la misma ventana. */
export function StartupGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    const started = Date.now();
    const finish = () => {
      const wait = Math.max(0, MIN_SHOW_MS - (Date.now() - started));
      setTimeout(() => setReady(true), wait);
    };
    // Primero busca actualizaciones (cada vez que se abre), luego carga la base.
    // Si la base falla, igual se abre la app: cada pantalla muestra su propio error.
    updateOnLaunch(setNote).finally(() => db.settings().then(finish, finish));
  }, []);

  if (!ready) return <StartupScreen note={note} />;
  return <>{children}</>;
}

export function StartupScreen({ note }: { note?: string | null }) {
  return (
    <div role="status" aria-label="Cargando Edumi" className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-6">
      <div className="app-bg" aria-hidden />
      <div className="relative flex flex-col items-center gap-5">
        <div className="edumi-loader">
          <span className="edumi-loader-dot" />
          <span className="edumi-loader-dot edumi-loader-dot--2" />
          <span className="edumi-loader-dot edumi-loader-dot--3" />
          <span className="edumi-loader-shadow" />
          <span className="edumi-loader-shadow edumi-loader-shadow--2" />
          <span className="edumi-loader-shadow edumi-loader-shadow--3" />
        </div>
        <div className="text-center">
          <img src={edumiLogo} alt="Edumi" className="mx-auto h-24 w-auto" />
          <p className="mt-1 text-sm text-slate-text">{note ?? "Preparando tu clase…"}</p>
        </div>
      </div>
    </div>
  );
}
