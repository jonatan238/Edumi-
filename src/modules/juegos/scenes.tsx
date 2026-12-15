import { useId } from "react";

/** Escenarios animados de los juegos. Cada tipo de juego usa uno. */
export type SceneKind = "dia" | "mar" | "bosque" | "espacio" | "confeti" | "desierto" | "ciudad" | "foco" | "lluvia" | "red";

/** Cada tipo de juego tiene su propio escenario, así dos juegos distintos nunca comparten fondo. */
export const SCENE_OF_KIND: Record<string, SceneKind> = {
  trivia: "dia",
  verdadero_falso: "mar",
  completar_espacios: "bosque",
  ordenar_oraciones: "espacio",
  memory: "confeti",
  ahorcado: "desierto",
  detectar_errores: "ciudad",
  jeopardy: "foco",
  taboo: "lluvia",
  unir: "red",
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
          {scene === "confeti" && (<><stop offset="0" stopColor="#fbcfe8" /><stop offset="1" stopColor="#fdf2f8" /></>)}
          {scene === "desierto" && (<><stop offset="0" stopColor="#fdba74" /><stop offset="1" stopColor="#fef3c7" /></>)}
          {scene === "ciudad" && (<><stop offset="0" stopColor="#1e1b4b" /><stop offset="1" stopColor="#4338ca" /></>)}
          {scene === "foco" && (<><stop offset="0" stopColor="#0c4a6e" /><stop offset="1" stopColor="#155e75" /></>)}
          {scene === "lluvia" && (<><stop offset="0" stopColor="#0f766e" /><stop offset="1" stopColor="#5eead4" /></>)}
          {scene === "red" && (<><stop offset="0" stopColor="#ede9fe" /><stop offset="1" stopColor="#c4b5fd" /></>)}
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

      {scene === "confeti" && (
        <g>
          {[40, 110, 180, 250, 320, 390, 460, 530, 600, 670, 740, 810, 880, 950].map((x, i) => (
            <rect
              key={x}
              x={x}
              y={-6 + (i % 4) * 3}
              width={i % 2 ? 9 : 6}
              height={i % 2 ? 5 : 8}
              rx="1"
              fill={["#f472b6", "#facc15", "#60a5fa", "#34d399", "#a78bfa"][i % 5]}
              className="scene-fall"
              style={{ animationDelay: `${-(i * 0.5)}s` }}
            />
          ))}
          <path d="M0 130 Q500 118 1000 130 V140 H0 Z" fill="#f9a8d4" />
        </g>
      )}

      {scene === "desierto" && (
        <g>
          <circle cx="160" cy="46" r="22" fill="#fde047" className="scene-sun" />
          <path d="M0 110 Q200 78 420 108 T1000 100 V140 H0 Z" fill="#f59e0b" />
          <path d="M0 128 Q260 110 520 126 T1000 122 V140 H0 Z" fill="#d97706" />
          <g>
            <rect x="744" y="74" width="12" height="46" rx="6" fill="#15803d" />
            <rect x="728" y="92" width="10" height="7" rx="3.5" fill="#15803d" />
            <rect x="728" y="82" width="7" height="14" rx="3.5" fill="#15803d" />
            <rect x="754" y="88" width="10" height="7" rx="3.5" fill="#15803d" />
          </g>
          <circle cx="0" cy="118" r="7" fill="#a16207" className="scene-roll" />
        </g>
      )}

      {scene === "ciudad" && (
        <g>
          <circle cx="880" cy="30" r="14" fill="#e0e7ff" />
          {[
            [20, 70, 70], [100, 50, 95], [160, 80, 55], [250, 60, 110], [320, 90, 80], [420, 55, 100],
            [485, 75, 65], [570, 60, 105], [640, 85, 75], [735, 55, 95], [800, 70, 60], [880, 90, 100],
          ].map(([x, w, h], i) => (
            <g key={x}>
              <rect x={x} y={140 - h} width={w} height={h} fill={i % 2 ? "#3730a3" : "#312e81"} />
              {h > 60 &&
                [0, 1].map((col) => (
                  <rect
                    key={col}
                    x={x + 10 + col * (w - 30)}
                    y={140 - h + 14}
                    width="10"
                    height="12"
                    rx="1"
                    fill="#fde68a"
                    className="scene-blink"
                    style={{ animationDelay: `${-((i + col) * 0.7)}s` }}
                  />
                ))}
            </g>
          ))}
        </g>
      )}

      {scene === "foco" && (
        <g>
          <g className="scene-sweep" style={{ transformOrigin: "500px 0px" }}>
            <polygon points="480,0 520,0 650,140 350,140" fill="#fef08a" opacity="0.28" />
          </g>
          <g className="scene-sweep" style={{ transformOrigin: "500px 0px", animationDelay: "-4s" }}>
            <polygon points="490,0 510,0 560,140 440,140" fill="#fef9c3" opacity="0.22" />
          </g>
          <circle cx="500" cy="2" r="9" fill="#fef9c3" />
          <path d="M0 128 Q500 118 1000 128 V140 H0 Z" fill="#083344" />
        </g>
      )}

      {scene === "lluvia" && (
        <g>
          <g className="scene-cloud">
            <ellipse cx="200" cy="30" rx="70" ry="18" fill="#115e59" opacity="0.9" />
            <ellipse cx="260" cy="22" rx="40" ry="20" fill="#115e59" opacity="0.9" />
          </g>
          <g className="scene-cloud" style={{ animationDelay: "-10s" }}>
            <ellipse cx="720" cy="26" rx="62" ry="16" fill="#115e59" opacity="0.9" />
          </g>
          {[90, 150, 230, 300, 380, 460, 540, 610, 690, 770, 850, 930].map((x, i) => (
            <line
              key={x}
              x1={x}
              x2={x - 6}
              y1="34"
              y2="50"
              stroke="#ccfbf1"
              strokeWidth="2"
              strokeLinecap="round"
              className="scene-rain"
              style={{ animationDelay: `${-((i * 0.37) % 1.6)}s` }}
            />
          ))}
          <path d="M0 132 Q250 124 500 132 T1000 130 V140 H0 Z" fill="#0f766e" />
        </g>
      )}

      {scene === "red" && (
        <g>
          {[[120, 50], [260, 100], [400, 40], [540, 96], [680, 36], [820, 90], [930, 50]].map(([x, y], i, all) =>
            i < all.length - 1 ? (
              <line key={`l${i}`} x1={x} y1={y} x2={all[i + 1][0]} y2={all[i + 1][1]} stroke="#8b5cf6" strokeWidth="2" opacity="0.45" />
            ) : null,
          )}
          {[[120, 50], [260, 100], [400, 40], [540, 96], [680, 36], [820, 90], [930, 50]].map(([x, y], i) => (
            <circle key={`n${i}`} cx={x} cy={y} r="6" fill="#7c3aed" className="scene-pulse-dot" style={{ animationDelay: `${-i * 0.6}s` }} />
          ))}
          <circle cx="120" cy="50" r="3.5" fill="#fff" className="scene-go-a" />
          <circle cx="400" cy="40" r="3.5" fill="#fff" className="scene-go-b" />
          <path d="M0 132 Q500 122 1000 132 V140 H0 Z" fill="#7c3aed" opacity="0.6" />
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
