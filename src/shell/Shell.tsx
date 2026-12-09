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
import { ErrorNotice } from "../ui";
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
      if (e.key === "F11") {
        e.preventDefault();
        void toggleFullscreen().catch((err) => setNotice(errorText(err)));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const Page = PAGES[route.page];
  return (
    <>
      <div className="app-bg" aria-hidden>
        <span className="blob blob-a" />
        <span className="blob blob-b" />
        <span className="blob blob-c" />
      </div>
      <div className="relative z-10 h-screen overflow-y-auto">
        <NavBar
          page={route.page}
          visible={settings.visibleModules}
          onNavigate={route.navigate}
          onSearch={() => setSearchOpen(true)}
          onFullscreen={() => void toggleFullscreen().catch((err) => setNotice(errorText(err)))}
        />
        <main className="mx-auto max-w-[1440px] px-4 pb-8 pt-20">
          {notice && <div className="mb-3"><ErrorNotice message={notice} /></div>}
          <Page params={route.params} navigate={route.navigate} page={route.page} />
        </main>
      </div>
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} onNavigate={route.navigate} />
    </>
  );
}
