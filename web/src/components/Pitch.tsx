// Terrain de 5 contre 5 vu en perspective depuis le rond central : bandes de gazon qui se resserrent
// vers le but du fond, lignes qui convergent. Tout est calculé une fois par une petite projection,
// sans transformation 3D CSS : le dessin reste net et les joueurs se placent au pixel près dessus.

export const PITCH_W = 400;
export const PITCH_H = 480;

const NEAR_Y = PITCH_H + 10; // bord proche, légèrement sous le cadre
const FAR_Y = 30; // ligne de but du fond
const NEAR_HALF = 236; // demi-largeur du terrain au premier plan (déborde un peu, comme vu de près)
const DEPTH = 0.9; // force de la perspective : 0 = vue de dessus

/** Échelle apparente à la profondeur d (0 = premier plan, 1 = ligne de but du fond). */
const scale = (d: number) => 1 / (1 + DEPTH * d);
const S1 = scale(1);
const HORIZON = (FAR_Y - NEAR_Y * S1) / (1 - S1);

/** Point du terrain (x de -0,5 à 0,5 sur la largeur, d en profondeur) vers les coordonnées du dessin. */
export function project(x: number, d: number) {
  const s = scale(d);
  return { x: PITCH_W / 2 + x * 2 * NEAR_HALF * s, y: HORIZON + (NEAR_Y - HORIZON) * s };
}

const pt = (x: number, d: number) => {
  const p = project(x, d);
  return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
};
const line = (points: [number, number][]) => `M${points.map(([x, d]) => pt(x, d)).join("L")}`;
const quad = (x0: number, x1: number, d0: number, d1: number) => `${line([[x0, d0], [x1, d0], [x1, d1], [x0, d1]])}Z`;

/** Cercle du terrain (rayon en largeur de terrain), échantillonné puis projeté : il devient une ellipse fuyante. */
function arc(cx: number, cd: number, r: number, from: number, to: number, ratio = 1.45) {
  const steps = 40;
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    // ratio : passe d'une unité de largeur à une unité de profondeur (le terrain est plus long que large)
    points.push([cx + r * Math.cos(a), cd + (r * Math.sin(a)) / ratio]);
  }
  return line(points);
}

const STRIPES = 9;
const HALFWAY = 0.1;

// Tracés précalculés au chargement du module (aucun calcul à chaque rendu).
const stripes = Array.from({ length: STRIPES }, (_, i) => quad(-1.2, 1.2, (i / STRIPES) * 1.08 - 0.04, ((i + 1) / STRIPES) * 1.08 - 0.04));
const field = quad(-0.5, 0.5, -0.2, 1);
const halfway = line([[-0.5, HALFWAY], [0.5, HALFWAY]]);
const centre = arc(0, HALFWAY, 0.15, 0, Math.PI * 2);
const box = line([[-0.24, 1], [-0.24, 0.8], [0.24, 0.8], [0.24, 1]]);
const smallBox = line([[-0.11, 1], [-0.11, 0.93], [0.11, 0.93], [0.11, 1]]);
const boxArc = arc(0, 0.8, 0.09, Math.PI, Math.PI * 2);
const spot = project(0, 0.86);

// But du fond : poteaux verticaux posés sur la ligne, filet qui recule derrière.
const postL = project(-0.075, 1);
const postR = project(0.075, 1);
const backL = project(-0.075, 1.05);
const backR = project(0.075, 1.05);
const GOAL_H = 26;

const LINES = [field, halfway, centre, box, smallBox, boxArc];

/**
 * Gazon émeraude profond aux couleurs du site : halo rose venu du fond (comme l'ambiance de l'app),
 * reflet jaune au premier plan, bords qui se fondent dans le noir du mur, lignes blanches légèrement lumineuses.
 */
export default function Pitch() {
  return (
    <svg viewBox={`0 0 ${PITCH_W} ${PITCH_H}`} className="absolute inset-0 size-full" aria-hidden preserveAspectRatio="none">
      <defs>
        <radialGradient id="pitch-spray" cx="50%" cy="0%" r="75%">
          <stop offset="0" stopColor="#ff4fbe" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#ff4fbe" stopOpacity="0.08" />
          <stop offset="1" stopColor="#ff4fbe" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pitch-marker" cx="50%" cy="105%" r="65%">
          <stop offset="0" stopColor="#f6e92e" stopOpacity="0.22" />
          <stop offset="1" stopColor="#f6e92e" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pitch-sky" cx="100%" cy="55%" r="55%">
          <stop offset="0" stopColor="#46b4ff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#46b4ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pitch-edges" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0c0a12" stopOpacity="0.75" />
          <stop offset="0.2" stopColor="#0c0a12" stopOpacity="0" />
          <stop offset="0.8" stopColor="#0c0a12" stopOpacity="0" />
          <stop offset="1" stopColor="#0c0a12" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id="pitch-depth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0c0a12" stopOpacity="0.3" />
          <stop offset="0.3" stopColor="#0c0a12" stopOpacity="0" />
          <stop offset="0.85" stopColor="#0c0a12" stopOpacity="0" />
          <stop offset="1" stopColor="#0c0a12" stopOpacity="0.35" />
        </linearGradient>
        <filter id="pitch-line-glow" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.4" />
        </filter>
        <pattern id="pitch-net" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 0L5 5M5 0L0 5" stroke="#fff" strokeOpacity="0.4" strokeWidth="0.6" />
        </pattern>
      </defs>

      {/* Gazon : bandes alternées qui s'affinent avec la distance */}
      <rect width={PITCH_W} height={PITCH_H} fill="#0b3a26" />
      {stripes.map((d, i) => (
        <path key={i} d={d} fill={i % 2 ? "#10553a" : "#0c4530"} />
      ))}

      {/* Lumières de l'app */}
      <rect width={PITCH_W} height={PITCH_H} fill="url(#pitch-spray)" />
      <rect width={PITCH_W} height={PITCH_H} fill="url(#pitch-sky)" />
      <rect width={PITCH_W} height={PITCH_H} fill="url(#pitch-marker)" />

      {/* Lignes : un halo flou dessous, le trait net dessus */}
      <g fill="none" strokeLinejoin="round">
        <g stroke="#ffd6f0" strokeOpacity="0.55" strokeWidth="3.2" filter="url(#pitch-line-glow)">
          {LINES.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
        <g stroke="#fff" strokeOpacity="0.88" strokeWidth="1.5">
          {LINES.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      </g>
      <circle cx={spot.x} cy={spot.y} r="1.8" fill="#fff" fillOpacity="0.85" />
      <circle cx={PITCH_W / 2} cy={project(0, HALFWAY).y} r="2.2" fill="#fff" fillOpacity="0.85" />

      {/* But */}
      <path
        d={`M${backL.x} ${backL.y - GOAL_H * 0.9}L${backR.x} ${backR.y - GOAL_H * 0.9}L${postR.x} ${postR.y - GOAL_H}L${postL.x} ${postL.y - GOAL_H}Z`}
        fill="url(#pitch-net)"
      />
      <path
        d={`M${postL.x} ${postL.y}L${postL.x} ${postL.y - GOAL_H}L${postR.x} ${postR.y - GOAL_H}L${postR.x} ${postR.y}`}
        fill="none"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />

      {/* Bords fondus dans le noir du site */}
      <rect width={PITCH_W} height={PITCH_H} fill="url(#pitch-edges)" />
      <rect width={PITCH_W} height={PITCH_H} fill="url(#pitch-depth)" />
    </svg>
  );
}
