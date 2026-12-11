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

/** Escenario SVG: se estira al ancho y mantiene el alto de su contenedor. Las animaciones están en games.css. */
export function GameScene({ scene, className = "" }: { scene: SceneKind; className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice" className={`absolute inset-0 h-full w-full ${className}`} aria-hidden>
      <defs>
        <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
          {scene === "dia" && (<><stop offset="0" stopColor="#7dd3fc" /><stop offset="1" stopColor="#e0f2fe" /></>)}
          {scene === "mar" && (<><stop offset="0" stopColor="#38bdf8" /><stop offset="1" stopColor="#0c4a6e" /></>)}
          {scene === "bosque" && (<><stop offset="0" stopColor="#bbf7d0" /><stop offset="1" stopColor="#fef9c3" /></>)}
          {scene === "espacio" && (<><stop offset="0" stopColor="#1e1b4b" /><stop offset="1" stopColor="#4c1d95" /></>)}
        </linearGradient>
      </defs>
      <rect width="400" height="160" fill={`url(#sky-${uid})`} />

      {scene === "dia" && (
        <g>
          <circle cx="330" cy="56" r="22" fill="#fde047" className="scene-sun" />
          <g className="scene-cloud" style={{ animationDelay: "0s" }}>
            <ellipse cx="70" cy="40" rx="30" ry="13" fill="#fff" opacity="0.95" />
            <ellipse cx="90" cy="34" rx="20" ry="14" fill="#fff" opacity="0.95" />
          </g>
          <g className="scene-cloud" style={{ animationDelay: "-9s" }}>
            <ellipse cx="220" cy="28" rx="24" ry="10" fill="#fff" opacity="0.85" />
            <ellipse cx="236" cy="23" rx="15" ry="11" fill="#fff" opacity="0.85" />
          </g>
          <path d="M0 120 Q90 80 190 115 T400 105 V160 H0 Z" fill="#86efac" />
          <path d="M0 140 Q120 105 240 135 T400 130 V160 H0 Z" fill="#4ade80" />
          <circle cx="60" cy="128" r="5" fill="#fb7185" />
          <circle cx="300" cy="134" r="5" fill="#fde047" />
        </g>
      )}

      {scene === "mar" && (
        <g>
          <g className="scene-fish" style={{ animationDelay: "0s" }}>
            <ellipse cx="120" cy="70" rx="16" ry="9" fill="#fb923c" />
            <path d="M134 70 L146 62 L146 78 Z" fill="#fb923c" />
            <circle cx="112" cy="68" r="2" fill="#1e293b" />
          </g>
          <g className="scene-fish" style={{ animationDelay: "-4s" }}>
            <ellipse cx="270" cy="92" rx="12" ry="7" fill="#facc15" />
            <path d="M258 92 L248 86 L248 98 Z" fill="#facc15" />
            <circle cx="276" cy="90" r="1.8" fill="#1e293b" />
          </g>
          {[60, 150, 240, 330].map((x, i) => (
            <circle key={x} cx={x} cy="150" r={3 + (i % 3)} fill="#e0f2fe" opacity="0.7" className="scene-bubble" style={{ animationDelay: `${-i * 1.5}s` }} />
          ))}
          <g className="scene-wave">
            <path d="M0 110 Q25 98 50 110 T100 110 T150 110 T200 110 T250 110 T300 110 T350 110 T400 110 T450 110 V160 H0 Z" fill="#38bdf8" opacity="0.8" />
          </g>
          <path d="M0 128 Q25 116 50 128 T100 128 T150 128 T200 128 T250 128 T300 128 T350 128 T400 128 V160 H0 Z" fill="#0ea5e9" />
        </g>
      )}

      {scene === "bosque" && (
        <g>
          <g className="scene-rays">
            {[0, 45, 90, 135].map((deg) => (
              <rect key={deg} x="196" y="-40" width="8" height="200" fill="#fef08a" opacity="0.35" transform={`rotate(${deg} 200 40)`} />
            ))}
          </g>
          <circle cx="200" cy="58" r="20" fill="#fde047" />
          <rect x="70" y="92" width="10" height="40" fill="#92400e" />
          <circle cx="75" cy="78" r="26" fill="#16a34a" />
          <rect x="310" y="96" width="10" height="36" fill="#92400e" />
          <circle cx="315" cy="82" r="22" fill="#15803d" />
          <path d="M0 150 Q100 120 200 140 T400 135 V160 H0 Z" fill="#65a30d" />
          <g className="scene-fly" style={{ animationDelay: "0s" }}>
            <ellipse cx="0" cy="0" rx="6" ry="4" fill="#f472b6" className="scene-flap" />
            <ellipse cx="6" cy="0" rx="6" ry="4" fill="#f9a8d4" className="scene-flap" style={{ animationDelay: "-0.3s" }} />
          </g>
        </g>
      )}

      {scene === "espacio" && (
        <g>
          {[[30, 20], [90, 40], [150, 14], [210, 52], [260, 18], [370, 30], [340, 70], [60, 80], [180, 90], [300, 110]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.2 : 1.4} fill="#fff" className="scene-star" style={{ animationDelay: `${-i * 0.4}s` }} />
          ))}
          <g className="scene-planet">
            <circle cx="320" cy="50" r="22" fill="#f59e0b" />
            <ellipse cx="320" cy="50" rx="36" ry="7" fill="none" stroke="#fde68a" strokeWidth="3" transform="rotate(-14 320 50)" />
          </g>
          <g className="scene-rocket">
            <path d="M92 120 L100 80 L108 120 Z" fill="#f8fafc" />
            <ellipse cx="100" cy="98" rx="8" ry="14" fill="#f8fafc" />
            <circle cx="100" cy="96" r="3" fill="#38bdf8" />
            <path d="M94 122 Q100 146 106 122 Z" fill="#fb923c" className="scene-flame" />
          </g>
          <path d="M0 150 Q200 128 400 150 V160 H0 Z" fill="#312e81" />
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
