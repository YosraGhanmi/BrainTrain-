import { Flower2, Leaf, Sun } from 'lucide-react';
import type { HolidayCampSeason } from '@/lib/content/types';

// A crystal snowflake like the poster's: pale blue arms with a warm centre
function Crystal({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const arm = (
    <g>
      <line x1="50" y1="50" x2="50" y2="8" />
      <line x1="50" y1="22" x2="40" y2="13" />
      <line x1="50" y1="22" x2="60" y2="13" />
      <line x1="50" y1="34" x2="42" y2="27" />
      <line x1="50" y1="34" x2="58" y2="27" />
    </g>
  );
  return (
    <svg viewBox="0 0 100 100" className={className} style={style} aria-hidden="true">
      <g stroke="#e0f2fe" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.95">
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 50 50)`}>
            {arm}
          </g>
        ))}
      </g>
      <g stroke="#7dd3fc" strokeWidth="1.6" strokeLinecap="round" fill="none">
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 50 50)`}>
            {arm}
          </g>
        ))}
      </g>
      <circle cx="50" cy="50" r="7" fill="#fbbf24" />
      <circle cx="50" cy="50" r="3" fill="#fef3c7" />
    </svg>
  );
}

const OTHER_ICON = { spring: Flower2, summer: Sun, autumn: Leaf } as const;

// Big shapes: where they sit, their size and drift speed
const SHAPES = [
  { className: 'right-[30%] top-[22%] h-16 w-16 sm:h-20 sm:w-20', duration: 8 },
  { className: 'right-[38%] top-[44%] h-9 w-9 sm:h-11 sm:w-11', duration: 6.5 },
  { className: 'right-[3%] top-[48%] h-12 w-12 sm:h-16 sm:w-16', duration: 9 },
  { className: 'left-[3%] top-[62%] h-8 w-8 opacity-60', duration: 7.5 },
  { className: 'left-[46%] top-[8%] h-7 w-7 opacity-70', duration: 10 },
];

// Falling snow / pollen: tiny soft dots
const DOTS = Array.from({ length: 28 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  top: `${(i * 53) % 100}%`,
  size: 3 + ((i * 7) % 5),
  opacity: 0.35 + ((i * 13) % 40) / 100,
}));

// The poster's backdrop: a deep-to-light gradient in the season's colour,
// blurred light spots, drifting dots and the season's shapes
export default function CampDecor({ season, background, dense = true }: { season: HolidayCampSeason; background: string; dense?: boolean }) {
  const Other = season === 'winter' ? null : OTHER_ICON[season];
  const shapes = dense ? SHAPES : SHAPES.slice(0, 3);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <style>{`
        @keyframes camp-drift { from { transform: translateY(-8px) rotate(-10deg); } to { transform: translateY(10px) rotate(12deg); } }
        @keyframes camp-fall { from { transform: translateY(-12px); } to { transform: translateY(14px); } }
        @media (prefers-reduced-motion: reduce) { .camp-drift { animation: none !important; } }
      `}</style>
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(115deg, ${background} 0%, color-mix(in srgb, ${background} 75%, white) 45%, color-mix(in srgb, ${background} 45%, white) 100%)`,
        }}
      />
      {/* Light spots, like an out-of-focus background */}
      <div className="absolute -right-24 -top-24 h-[28rem] w-[28rem] rounded-full bg-white/30 blur-3xl" />
      <div className="absolute bottom-[-6rem] right-[20%] h-72 w-72 rounded-full bg-white/20 blur-3xl" />
      <div className="absolute bottom-[-8rem] left-[-6rem] h-80 w-80 rounded-full blur-3xl" style={{ backgroundColor: `color-mix(in srgb, ${background} 70%, black)`, opacity: 0.35 }} />
      <div className="absolute right-[8%] top-[60%] h-40 w-40 rounded-full bg-emerald-200/20 blur-3xl" />
      {DOTS.slice(0, dense ? DOTS.length : 14).map((dot, i) => (
        <span
          key={i}
          className="camp-drift absolute rounded-full bg-white"
          style={{
            left: dot.left,
            top: dot.top,
            width: dot.size,
            height: dot.size,
            opacity: dot.opacity,
            filter: dot.size > 5 ? 'blur(1px)' : undefined,
            animation: `camp-fall ${5 + (i % 5)}s ease-in-out ${-i * 0.7}s infinite alternate`,
          }}
        />
      ))}
      {shapes.map((shape, i) =>
        Other ? (
          <Other
            key={i}
            strokeWidth={1.5}
            className={`camp-drift absolute text-white/70 ${shape.className}`}
            style={{ animation: `camp-drift ${shape.duration}s ease-in-out ${-i * 1.3}s infinite alternate` }}
          />
        ) : (
          <Crystal
            key={i}
            className={`camp-drift absolute drop-shadow-[0_4px_10px_rgba(30,58,138,0.35)] ${shape.className}`}
            style={{ animation: `camp-drift ${shape.duration}s ease-in-out ${-i * 1.3}s infinite alternate` }}
          />
        ),
      )}
    </div>
  );
}
