import { useCallback, useEffect, useMemo, useState } from "react";

export const PAGE_IDS = [
  "inicio",
  "cursos",
  "ruleta",
  "juegos",
  "planificador",
  "material",
  "traductorado",
  "biblioteca",
  "academica",
  "modo-clase",
  "asistente",
  "configuracion",
] as const;
export type PageId = (typeof PAGE_IDS)[number];

export function parseHash(hash: string): { page: PageId; params: URLSearchParams } {
  const raw = hash.replace(/^#\/?/, "");
  const [path, query = ""] = raw.split("?");
  const page = (PAGE_IDS as readonly string[]).includes(path) ? (path as PageId) : "inicio";
  return { page, params: new URLSearchParams(query) };
}

/** Navegación por hash: funciona igual en la app de escritorio y en la vista previa. */
export function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const route = useMemo(() => parseHash(hash), [hash]);
  const navigate = useCallback((to: string) => {
    window.location.hash = `/${to}`;
  }, []);
  return { ...route, navigate };
}
