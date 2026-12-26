import { cn } from "@/lib/utils";

/**
 * Flat "fashion sketch" illustrations of the four launch garments.
 * Placeholder imagery until real product photography exists; every piece
 * uses design tokens so it stays on-palette. Decorative: aria-hidden.
 */

export type Garment = "kurta" | "sherwani" | "waistcoat" | "shalwar-kameez";

type Tone = { body: string; trim: string; detail: string };

const tones: Record<Garment, Tone> = {
  kurta: { body: "fill-surface", trim: "fill-ornament", detail: "fill-ornament" },
  sherwani: { body: "fill-[#e8dcc4]", trim: "fill-ornament", detail: "fill-accent" },
  waistcoat: { body: "fill-accent", trim: "fill-ornament", detail: "fill-ornament" },
  "shalwar-kameez": { body: "fill-[#4a4038]", trim: "fill-ornament", detail: "fill-[#e8dcc4]" },
};

const line = "stroke-foreground/60";
const sw = 1.4;

function Sleeves({ tone, length = 146 }: { tone: Tone; length?: number }) {
  return (
    <g className={line} strokeWidth={sw} strokeLinejoin="round">
      <path className={tone.body} d={`M66 30 L40 40 Q30 90 24 ${length} L44 ${length + 4} L58 74 Z`} />
      <path className={tone.body} d={`M134 30 L160 40 Q170 90 176 ${length} L156 ${length + 4} L142 74 Z`} />
      {/* cuffs */}
      <path className={tone.trim} d={`M25 ${length - 8} L44 ${length - 4} L44 ${length + 4} L24 ${length} Z`} />
      <path className={tone.trim} d={`M175 ${length - 8} L156 ${length - 4} L156 ${length + 4} L176 ${length} Z`} />
    </g>
  );
}

function Buttons({ from, to, step, className }: { from: number; to: number; step: number; className: string }) {
  const ys: number[] = [];
  for (let y = from; y <= to; y += step) ys.push(y);
  return (
    <g className={className}>
      {ys.map((y) => (
        <circle key={y} cx={100} cy={y} r={2.2} />
      ))}
    </g>
  );
}

function Kurta({ tone, hem = 236 }: { tone: Tone; hem?: number }) {
  return (
    <g>
      <Sleeves tone={tone} />
      <g className={line} strokeWidth={sw} strokeLinejoin="round">
        <path className={tone.body} d={`M84 24 L66 30 L58 74 L56 ${hem} L144 ${hem} L142 74 L134 30 L116 24 Q100 34 84 24 Z`} />
        <path className={tone.trim} d={`M56.3 ${hem - 12} L143.7 ${hem - 12} L144 ${hem} L56 ${hem} Z`} />
        <path className={tone.trim} d="M84 24 Q100 34 116 24 L116 18 Q100 28 84 18 Z" />
        <path fill="none" d="M100 31 L100 92" />
        {/* side slits */}
        <path fill="none" d={`M58 ${hem - 40} L58 ${hem}`} />
        <path fill="none" d={`M142 ${hem - 40} L142 ${hem}`} />
      </g>
      <Buttons from={42} to={86} step={14} className={tone.detail} />
    </g>
  );
}

function Sherwani({ tone }: { tone: Tone }) {
  return (
    <g>
      <Sleeves tone={tone} length={156} />
      <g className={line} strokeWidth={sw} strokeLinejoin="round">
        <path className={tone.body} d="M82 22 L64 30 L56 76 L50 246 L150 246 L144 76 L136 30 L118 22 Q100 30 82 22 Z" />
        {/* embroidered collar and hem */}
        <path className={tone.trim} d="M82 22 Q100 30 118 22 L118 13 Q100 22 82 13 Z" />
        <path className={tone.trim} d="M50.4 234 L149.6 234 L150 246 L50 246 Z" />
        <path fill="none" d="M100 28 L100 246" />
        {/* embroidered border along the front opening */}
        <path className={tone.trim} fillOpacity={0.6} stroke="none" d="M96 30 L100 32 L104 30 L104 234 L96 234 Z" />
      </g>
      <Buttons from={40} to={152} step={14} className={tone.detail} />
    </g>
  );
}

function Waistcoat({ tone }: { tone: Tone }) {
  return (
    <g>
      {/* shirt showing through the V */}
      <path className="fill-surface stroke-foreground/60" strokeWidth={sw} d="M82 24 L100 98 L118 24 Q100 32 82 24 Z" />
      <g className={line} strokeWidth={sw} strokeLinejoin="round">
        <path className={tone.body} d="M82 24 L62 32 Q68 58 60 78 L60 162 L100 178 L140 162 L140 78 Q132 58 138 32 L118 24 L100 98 Z" />
        <path fill="none" d="M100 98 L100 178" />
        <path className={tone.trim} stroke="none" d="M70 122 L88 119 L88 123 L70 126 Z" />
        <path className={tone.trim} stroke="none" d="M112 119 L130 122 L130 126 L112 123 Z" />
        <path className={tone.trim} stroke="none" d="M114 70 L128 68 L128 72 L114 74 Z" />
      </g>
      <Buttons from={108} to={164} step={14} className={tone.detail} />
    </g>
  );
}

function ShalwarKameez({ tone }: { tone: Tone }) {
  return (
    <g>
      <g className={line} strokeWidth={sw} strokeLinejoin="round">
        {/* shalwar: full and loose, gathered at the ankle */}
        <path className={tone.body} d="M64 150 L136 150 L148 226 L131 254 L109 254 L100 196 L91 254 L69 254 L52 226 Z" />
        <path className={tone.trim} d="M69 247 L91 247 L91 254 L69 254 Z" />
        <path className={tone.trim} d="M109 247 L131 247 L131 254 L109 254 Z" />
      </g>
      <Kurta tone={tone} hem={176} />
    </g>
  );
}

const pieces: Record<Garment, (p: { tone: Tone }) => React.ReactElement> = {
  kurta: Kurta,
  sherwani: Sherwani,
  waistcoat: Waistcoat,
  "shalwar-kameez": ShalwarKameez,
};

export function GarmentArt({ garment, className }: { garment: Garment; className?: string }) {
  const Piece = pieces[garment];
  return (
    <svg viewBox="0 0 200 260" aria-hidden="true" className={cn("h-auto w-full", className)}>
      <Piece tone={tones[garment]} />
    </svg>
  );
}

/**
 * A faceless figure wearing a garment, for "before/after" try-on visuals.
 * `garment` omitted = plain figure in a white kurta (the "your photo" state).
 */
export function TryOnFigure({ garment = "kurta", className }: { garment?: Garment; className?: string }) {
  const Piece = pieces[garment];
  const legs = garment === "sherwani" ? 266 : garment === "shalwar-kameez" ? 270 : 256;
  return (
    <svg viewBox="0 0 200 300" aria-hidden="true" className={cn("h-auto w-full", className)}>
      <g className="fill-[#c9a98a] stroke-foreground/50" strokeWidth={1.2}>
        {/* legs + khussa */}
        {garment !== "shalwar-kameez" && (
          <>
            <path className="fill-surface" d={`M82 ${legs - 10} L80 290 L94 290 L98 ${legs - 10} Z`} />
            <path className="fill-surface" d={`M118 ${legs - 10} L120 290 L106 290 L102 ${legs - 10} Z`} />
          </>
        )}
        <path className="fill-foreground/85" d="M74 288 Q86 284 96 290 L96 294 L72 294 Z" />
        <path className="fill-foreground/85" d="M126 288 Q114 284 104 290 L104 294 L128 294 Z" />
        {/* neck + head */}
        <path d="M93 30 L107 30 L108 46 L92 46 Z" />
        <ellipse cx="100" cy="20" rx="14" ry="17" />
        <path className="fill-foreground/85" stroke="none" d="M86 18 Q86 2 100 3 Q114 2 114 18 Q108 9 100 10 Q92 9 86 18 Z" />
      </g>
      <g transform="translate(0 24)">
        <Piece tone={tones[garment]} />
      </g>
    </svg>
  );
}
