import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Loader2, Search } from "lucide-react";
import { fuentesPara, limpiarPalabra, TITULO_GRUPO, type FuenteDiccionario, type GrupoFuente } from "../../domain/diccionario";
import { consultar, type Direccion, type ResultadoConsulta } from "../../lib/diccionarioApi";
import { useTable } from "../../lib/hooks";
import { Button, Card, Chip, Empty, TextInput } from "../../ui";

/** Abre el enlace en el navegador del sistema. Fuera de la app (vista previa) usa una pestaña nueva. */
async function abrirEnlace(url: string) {
  try {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

const GRUPOS: GrupoFuente[] = ["oficial", "referencia", "traduccion"];

const DIRECCIONES: { id: Direccion; label: string }[] = [
  { id: "en-es", label: "Inglés → Español" },
  { id: "es-en", label: "Español → Inglés" },
];

/** Consulta de palabras: glosario propio, definiciones y traducción dentro de la app, y enlaces a otros diccionarios. */
export default function DiccionarioTab() {
  const [texto, setTexto] = useState("");
  const [buscado, setBuscado] = useState("");
  const [direccion, setDireccion] = useState<Direccion>("en-es");
  const [resultado, setResultado] = useState<ResultadoConsulta | null>(null);
  const [cargando, setCargando] = useState(false);
  const glossary = useTable("glossary_entries");

  const palabra = limpiarPalabra(buscado);
  const fuentes = useMemo(() => fuentesPara(palabra), [palabra]);

  useEffect(() => {
    if (!palabra) {
      setResultado(null);
      return;
    }
    let vigente = true;
    setCargando(true);
    setResultado(null);
    consultar(palabra, direccion)
      .then((r) => {
        if (vigente) setResultado(r);
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [palabra, direccion]);

  const enGlosario = useMemo(() => {
    if (!palabra) return [];
    const p = palabra.toLowerCase();
    return glossary.rows.filter((e) => `${e.term} ${e.equivalent}`.toLowerCase().includes(p));
  }, [palabra, glossary.rows]);

  const porGrupo = (grupo: GrupoFuente): FuenteDiccionario[] => fuentes.filter((f) => f.grupo === grupo);

  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <Card className="space-y-4">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setBuscado(texto);
          }}
        >
          <TextInput value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribí una palabra…" aria-label="Palabra a consultar" className="flex-1" />
          <Button type="submit" icon={<Search size={14} />} disabled={!limpiarPalabra(texto)}>
            Buscar
          </Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {DIRECCIONES.map((d) => (
            <button key={d.id} type="button" onClick={() => setDireccion(d.id)} aria-pressed={direccion === d.id}>
              <Chip tone={direccion === d.id ? "blue" : "mist"}>{d.label}</Chip>
            </button>
          ))}
        </div>
        <p className="text-[12px] text-slate-text">
          Las definiciones vienen de un diccionario de inglés (dictionaryapi.dev) y las traducciones de MyMemory. Son servicios gratuitos: la traducción automática de una sola palabra puede ser imprecisa, por eso abajo hay enlaces a otros diccionarios.
        </p>
      </Card>

      <div className="space-y-4">
        {!palabra ? (
          <Empty>Escribí una palabra para ver el glosario, las definiciones y la traducción.</Empty>
        ) : (
          <>
            <Card>
              <div className="section-label mb-2">En tu glosario · {enGlosario.length}</div>
              {enGlosario.length === 0 ? (
                <p className="text-[12px] text-slate-text">La palabra no está en tu glosario.</p>
              ) : (
                <ul className="space-y-1.5">
                  {enGlosario.map((e) => (
                    <li key={e.id} className="rounded-xl bg-white/80 px-3 py-2 text-[12px]">
                      <span className="font-semibold">{String(e.term)}</span>
                      <span className="text-slate-text"> → {String(e.equivalent)}</span>
                      {String(e.notes ?? "") !== "" && <div className="text-slate-text">{String(e.notes)}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {cargando && (
              <Card className="flex items-center gap-2 text-sm text-slate-text">
                <Loader2 size={16} className="animate-spin" /> Buscando…
              </Card>
            )}

            {resultado && (
              <>
                {direccion === "en-es" && (
                  <Card>
                    <div className="section-label mb-2">Definición en inglés</div>
                    {resultado.errorDefinicion ? (
                      <p className="text-[12px] text-rosa">{resultado.errorDefinicion}</p>
                    ) : !resultado.definicion ? (
                      <p className="text-[12px] text-slate-text">No está en el diccionario de inglés. Probá con la forma base de la palabra o con los enlaces de abajo.</p>
                    ) : (
                      <div className="space-y-3">
                        {resultado.definicion.fonetica && <div className="text-[12px] text-slate-text">{resultado.definicion.fonetica}</div>}
                        {resultado.definicion.significados.map((s, i) => (
                          <div key={i}>
                            <div className="text-[12px] font-semibold italic text-azul">{s.categoria}</div>
                            <ol className="ml-4 list-decimal space-y-1 text-sm">
                              {s.definiciones.map((d, j) => (
                                <li key={j}>{d}</li>
                              ))}
                            </ol>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                )}

                <Card>
                  <div className="section-label mb-2">{direccion === "en-es" ? "Traducción al español" : "Traducción al inglés"}</div>
                  {resultado.errorTraduccion ? (
                    <p className="text-[12px] text-rosa">{resultado.errorTraduccion}</p>
                  ) : resultado.traducciones.length === 0 ? (
                    <p className="text-[12px] text-slate-text">Sin traducciones para esta palabra.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {resultado.traducciones.map((t) => (
                        <Chip key={t} tone="blue">
                          {t}
                        </Chip>
                      ))}
                    </div>
                  )}
                </Card>
              </>
            )}

            {GRUPOS.map((grupo) => (
              <Card key={grupo}>
                <div className="section-label mb-2">Más diccionarios · {TITULO_GRUPO[grupo]}</div>
                <ul className="divide-y divide-silver/60">
                  {porGrupo(grupo).map((f) => (
                    <li key={f.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">{f.nombre}</div>
                        <div className="text-[12px] text-slate-text">{f.descripcion}</div>
                      </div>
                      <Button variant="secondary" className="h-9 shrink-0 px-3 text-xs" icon={<ExternalLink size={13} />} onClick={() => void abrirEnlace(f.url)}>
                        Abrir
                      </Button>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
