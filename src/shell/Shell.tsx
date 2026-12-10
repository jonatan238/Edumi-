import { useEffect, useRef, useState, type ComponentType } from "react";
import { useRoute } from "./routes";
import type { PageId } from "./routes";
import type { PageProps } from "./types";
import { NavBar } from "./NavBar";
import { SearchModal } from "./SearchModal";
import { useSettings } from "../lib/settings";
import { purgeExpiredTrash } from "../lib/trash";
import { errorText } from "../lib/db";
import { toggleFullscreen } from "../lib/window";
import { ErrorNotice, Modal } from "../ui";
import { TutorialProvider, type TutorialEstado } from "./tutorial/TutorialProvider";
import InicioPage from "../modules/inicio/InicioPage";
import CursosPage from "../modules/cursos/CursosPage";
import RuletaPage from "../modules/ruleta/RuletaPage";
import JuegosPage from "../modules/juegos/JuegosPage";
import PlanificadorPage from "../modules/planificador/PlanificadorPage";
import MaterialPage from "../modules/material/MaterialPage";
import TraductoradoPage from "../modules/traductorado/TraductoradoPage";
import BibliotecaPage from "../modules/biblioteca/BibliotecaPage";
import AcademicaPage from "../modules/academica/AcademicaPage";
import ModoClasePage from "../modules/modo-clase/ModoClasePage";
import AsistentePage from "../modules/asistente/AsistentePage";
import ConfiguracionPage from "../modules/configuracion/ConfiguracionPage";

const PAGES: Record<PageId, ComponentType<PageProps>> = {
  inicio: InicioPage,
  cursos: CursosPage,
  ruleta: RuletaPage,
  juegos: JuegosPage,
  planificador: PlanificadorPage,
  material: MaterialPage,
  traductorado: TraductoradoPage,
  biblioteca: BibliotecaPage,
  academica: AcademicaPage,
  "modo-clase": ModoClasePage,
  asistente: AsistentePage,
  configuracion: ConfiguracionPage,
};

export default function Shell() {
  const route = useRoute();
  const settings = useSettings();
  const [searchOpen, setSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const purgedOnce = useRef(false);

  // Al abrir la app, la papelera se vacía de lo vencido (una sola vez por sesión).
  useEffect(() => {
    if (purgedOnce.current || Object.keys(settings.values).length === 0) return;
    purgedOnce.current = true;
    const days = Number(settings.values.trashRetentionDays ?? "30") || 30;
    purgeExpiredTrash(days).catch((e) => setNotice(errorText(e)));
  }, [settings.values]);

  // Ctrl+K abre la búsqueda; F11 alterna pantalla completa.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
      // ? muestra los atajos, salvo cuando se está escribiendo en un campo.
      const target = e.target as HTMLElement | null;
      const typing = target?.matches?.("input, textarea, select, [contenteditable=true]") ?? false;
      if (e.key === "?" && !typing) {
        e.preventDefault();
        setHelpOpen(true);
      }
      if (e.key === "F11") {
        e.preventDefault();
        void toggleFullscreen().catch((err) => setNotice(errorText(err)));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Preferencias cargadas: si nunca se ofreció el tutorial, se muestra el aviso de primera apertura.
  const loaded = Object.keys(settings.values).length > 0;
  const estadoTutorial = loaded ? ((settings.values.tutorialEstado ?? "") as TutorialEstado) : null;

  const Page = PAGES[route.page];
  return (
    <TutorialProvider
      page={route.page}
      navigate={route.navigate}
      estado={estadoTutorial}
      onEstado={(estado) => void settings.set("tutorialEstado", estado)}
    >
    <>
      <div className="app-bg" aria-hidden>
        <span className="blob blob-a" />
        <span className="blob blob-b" />
        <span className="blob blob-c" />
      </div>
      <div className="relative z-10 h-screen overflow-y-auto app-scroll">
        <NavBar
          page={route.page}
          visible={settings.visibleModules}
          onNavigate={route.navigate}
          onSearch={() => setSearchOpen(true)}
        />
        <main className="mx-auto flex min-h-[calc(100vh-1rem)] w-full flex-col px-4 pb-6 pt-[4.75rem] max-md:pt-[8.75rem] [&>*:last-child]:flex-1">
          {notice && <div className="mb-3"><ErrorNotice message={notice} /></div>}
          <Page params={route.params} navigate={route.navigate} page={route.page} />
        </main>
      </div>
      <Modal open={helpOpen} title="Atajos de teclado" onClose={() => setHelpOpen(false)}>
        <ul className="space-y-2 text-sm">
          <Shortcut keys="Ctrl + K" text="Buscar en toda la app" />
          <Shortcut keys="F11" text="Pantalla completa" />
          <Shortcut keys="?" text="Mostrar esta ayuda" />
          <Shortcut keys="Esc" text="Cerrar ventanas y la ruleta en pantalla grande" />
          <li className="pt-2 text-[12px] font-semibold text-slate-text">En Modo clase</li>
          <Shortcut keys="← →" text="Pregunta anterior o siguiente" />
          <Shortcut keys="Espacio" text="Revelar la respuesta" />
          <Shortcut keys="P" text="Pausar o iniciar el tiempo" />
          <Shortcut keys="Ctrl + Z" text="Deshacer el último cambio" />
        </ul>
      </Modal>
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} onNavigate={route.navigate} />
    </>
    </TutorialProvider>
  );
}

function Shortcut({ keys, text }: { keys: string; text: string }) {
  return (
    <li className="flex items-center justify-between gap-4">
      <span className="text-slate-text">{text}</span>
      <kbd className="rounded-md bg-white px-2 py-0.5 font-mono text-[12px] shadow-sm">{keys}</kbd>
    </li>
  );
}
