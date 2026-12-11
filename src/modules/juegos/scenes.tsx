import { useId } from "react";

/** Escenarios animados de los juegos. Cada tipo de juego usa uno. */
export type SceneKind = "dia" | "mar" | "bosque" | "espacio";

export const SCENE_OF_KIND: Record<string, SceneKind> = {
  trivia: "dia",
  detectar_errores: "dia",
  taboo: "dia",
  verdadero_falso: "mar",
  memory: "mar",
  completar_espacios: "bosque",
  ahorcado: "bosque",
  ordenar_oraciones: "espacio",
  jeopardy: "espacio",
};

export const sceneOf = (kind: string): SceneKind => SCENE_OF_KIND[kind] ?? "dia";

/**
 * Escenario en franja ancha (viewBox 1000×140). Se ancla abajo (xMidYMax): lo importante del dibujo
 * está en la mitad inferior, que es la que siempre se ve aunque el encabezado sea bajo o muy ancho.
 */
export function GameScene({ scene, className = "" }: { scene: SceneKind; className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 1000 140" preserveAspectRatio="xMidYMax slice" className={`absolute inset-0 h-full w-full ${className}`} aria-hidden>
      <defs>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          {scene === "dia" && (<><stop offset="0" stopColor="#7dd3fc" /><stop offset="1" stopColor="#e0f2fe" /></>)}
          {scene === "mar" && (<><stop offset="0" stopColor="#38bdf8" /><stop offset="1" stopColor="#0c4a6e" /></>)}
          {scene === "bosque" && (<><stop offset="0" stopColor="#bbf7d0" /><stop offset="1" stopColor="#fef9c3" /></>)}
          {scene === "espacio" && (<><stop offset="0" stopColor="#1e1b4b" /><stop offset="1" stopColor="#4c1d95" /></>)}
        </linearGradient>
      </defs>
      <rect width="1000" height="140" fill={`url(#sky-${uid})`} />

      {scene === "dia" && (
        <g>
          <circle cx="840" cy="80" r="28" fill="#fde047" className="scene-sun" />
          <g className="scene-cloud">
            <ellipse cx="180" cy="62" rx="44" ry="16" fill="#fff" opacity="0.95" />
            <ellipse cx="216" cy="54" rx="28" ry="18" fill="#fff" opacity="0.95" />
          </g>
          <g className="scene-cloud" style={{ animationDelay: "-9s" }}>
            <ellipse cx="560" cy="48" rx="34" ry="12" fill="#fff" opacity="0.85" />
            <ellipse cx="578" cy="42" rx="20" ry="13" fill="#fff" opacity="0.85" />
          </g>
          <path d="M0 104 Q150 74 320 102 T640 100 T1000 94 V140 H0 Z" fill="#86efac" />
          <path d="M0 122 Q220 98 460 120 T960 116 V140 H0 Z" fill="#4ade80" />
          <circle cx="120" cy="130" r="5" fill="#fb7185" />
          <circle cx="410" cy="132" r="5" fill="#fde047" />
          <circle cx="730" cy="131" r="5" fill="#fb7185" />
        </g>
      )}

      {scene === "mar" && (
        <g>
          <g className="scene-wave">
            <path d="M0 92 Q25 80 50 92 T100 92 T150 92 T200 92 T250 92 T300 92 T350 92 T400 92 T450 92 T500 92 T550 92 T600 92 T650 92 T700 92 T750 92 T800 92 T850 92 T900 92 T950 92 T1000 92 V140 H0 Z" fill="#38bdf8" opacity="0.85" />
          </g>
          <g className="scene-fish" style={{ animationDelay: "0s" }}>
            <ellipse cx="260" cy="112" rx="22" ry="12" fill="#fb923c" />
            <path d="M280 112 L298 102 L298 122 Z" fill="#fb923c" />
            <circle cx="250" cy="109" r="2.6" fill="#1e293b" />
          </g>
          <g className="scene-fish" style={{ animationDelay: "-4s" }}>
            <ellipse cx="700" cy="122" rx="16" ry="9" fill="#facc15" />
            <path d="M684 122 L672 116 L672 128 Z" fill="#facc15" />
            <circle cx="708" cy="120" r="2" fill="#1e293b" />
          </g>
          {[120, 380, 640, 900].map((x, i) => (
            <circle key={x} cx={x} cy="134" r={3 + (i % 3)} fill="#e0f2fe" opacity="0.7" className="scene-bubble" style={{ animationDelay: `${-i * 1.5}s` }} />
          ))}
          <path d="M0 132 Q250 124 500 132 T1000 130 V140 H0 Z" fill="#0c4a6e" />
        </g>
      )}

      {scene === "bosque" && (
        <g>
          <g className="scene-rays">
            {[0, 45, 90, 135].map((deg) => (
              <rect key={deg} x="496" y="-40" width="8" height="200" fill="#fef08a" opacity="0.35" transform={`rotate(${deg} 500 60)`} />
            ))}
          </g>
          <circle cx="500" cy="62" r="22" fill="#fde047" />
          {[130, 330, 680, 880].map((x, i) => (
            <g key={x}>
              <rect x={x - 6} y="92" width="12" height="40" fill="#92400e" />
              <circle cx={x} cy={84 + (i % 2) * 4} r={28 + (i % 2) * 4} fill={i % 2 ? "#15803d" : "#16a34a"} />
            </g>
          ))}
          <path d="M0 122 Q250 108 500 124 T1000 120 V140 H0 Z" fill="#65a30d" />
          <g className="scene-fly" style={{ animationDelay: "0s" }}>
            <ellipse cx="0" cy="0" rx="7" ry="5" fill="#f472b6" className="scene-flap" />
            <ellipse cx="8" cy="0" rx="7" ry="5" fill="#f9a8d4" className="scene-flap" style={{ animationDelay: "-0.3s" }} />
          </g>
        </g>
      )}

      {scene === "espacio" && (
        <g>
          {[[40, 20], [120, 52], [210, 14], [300, 44], [390, 18], [470, 58], [560, 24], [650, 40], [730, 12], [60, 84], [260, 96], [420, 110], [580, 92], [760, 118], [960, 30]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.4 : 1.5} fill="#fff" className="scene-star" style={{ animationDelay: `${-i * 0.4}s` }} />
          ))}
          <g className="scene-planet">
            <circle cx="840" cy="92" r="26" fill="#f59e0b" />
            <ellipse cx="840" cy="92" rx="42" ry="8" fill="none" stroke="#fde68a" strokeWidth="3" transform="rotate(-14 840 92)" />
          </g>
          <g className="scene-rocket">
            <path d="M192 118 L200 66 L208 118 Z" fill="#f8fafc" />
            <ellipse cx="200" cy="90" rx="10" ry="18" fill="#f8fafc" />
            <circle cx="200" cy="86" r="4" fill="#38bdf8" />
            <path d="M192 120 Q200 146 208 120 Z" fill="#fb923c" className="scene-flame" />
          </g>
          <path d="M0 126 Q250 114 500 128 T1000 122 V140 H0 Z" fill="#312e81" />
        </g>
      )}
    </svg>
  );
}

/** Pipo: la mascota de los juegos. Un personaje redondo que rebota despacio. */
export function Mascot({ color, className = "" }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width="64" height="64" className={`mascot-bob ${className}`} aria-hidden>
      <line x1="32" y1="10" x2="32" y2="3" stroke={color} strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="2.5" r="3.5" fill="#fde047" />
      <ellipse cx="32" cy="36" rx="25" ry="23" fill={color} />
      <ellipse cx="32" cy="40" rx="18" ry="12" fill="#fff" opacity="0.25" />
      <circle cx="23" cy="32" r="5" fill="#fff" />
      <circle cx="41" cy="32" r="5" fill="#fff" />
      <circle cx="24" cy="33" r="2.4" fill="#1e293b" />
      <circle cx="42" cy="33" r="2.4" fill="#1e293b" />
      <circle cx="18" cy="42" r="3" fill="#fb7185" opacity="0.7" />
      <circle cx="46" cy="42" r="3" fill="#fb7185" opacity="0.7" />
      <path d="M26 42 Q32 48 38 42" fill="none" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
