import { memo } from 'react';

interface PixelCell {
  readonly x: number;
  readonly y: number;
  readonly fill: string;
  readonly opacity: number;
}

/** Deterministic mixed monochrome (soft grey, white, black) pixel scatter rendered crisply on a tile. */
const MIXED_PIXEL_CELLS: readonly PixelCell[] = (() => {
  const cells: PixelCell[] = [];
  const palette = [
    { fill: '#111111', opacity: 0.18 },
    { fill: '#111111', opacity: 0.1 },
    { fill: '#71717A', opacity: 0.2 },
    { fill: '#A1A1AA', opacity: 0.24 },
    { fill: '#D4D4D8', opacity: 0.34 },
    { fill: '#FFFFFF', opacity: 0.72 },
    { fill: '#FFFFFF', opacity: 0.45 },
  ];

  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // 240x240 repeating crisp 6px pixel grid tile
  for (let i = 0; i < 115; i++) {
    const col = Math.floor(nextRand() * 40);
    const row = Math.floor(nextRand() * 40);
    const tone = palette[Math.floor(nextRand() * palette.length)];
    cells.push({
      x: col * 6,
      y: row * 6,
      fill: tone.fill,
      opacity: tone.opacity,
    });
  }
  return cells;
})();

/**
 * Persistent soft grey, white, and black mixed-pixels backdrop with subtle halftone dot texture
 * and faint cloud-like radial gradients. Revealed only while a page card scales down to 0.80.
 */
export const TransitionBackdrop = memo(function TransitionBackdrop() {
  return (
    <div
      aria-hidden="true"
      data-testid="page-transition-backdrop"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden bg-[#ECECEE]"
    >
      {/* Faint cloud-like monochrome radial gradients */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: [
            'radial-gradient(62% 54% at 18% 22%, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0) 70%)',
            'radial-gradient(52% 48% at 84% 26%, rgba(220,222,228,0.72) 0%, rgba(220,222,228,0) 68%)',
            'radial-gradient(56% 52% at 68% 82%, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0) 70%)',
            'radial-gradient(48% 44% at 24% 84%, rgba(17,17,17,0.065) 0%, rgba(17,17,17,0) 68%)',
            'radial-gradient(44% 40% at 50% 50%, rgba(255,255,255,0.55) 0%, rgba(236,236,238,0) 75%)',
          ].join(', '),
        }}
      />

      {/* Subtle halftone dot texture */}
      <div
        className="absolute inset-0 opacity-65"
        style={{
          backgroundImage:
            'radial-gradient(rgba(17, 17, 17, 0.14) 0.9px, transparent 0.9px)',
          backgroundSize: '10px 10px',
        }}
      />

      {/* Crisp mixed soft-grey, white, and black square pixel scatter */}
      <svg
        className="absolute inset-0 h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
        shapeRendering="crispEdges"
      >
        <defs>
          <pattern
            id="mixed-pixel-backdrop-tile"
            width="240"
            height="240"
            patternUnits="userSpaceOnUse"
          >
            {MIXED_PIXEL_CELLS.map((cell, idx) => (
              <rect
                key={idx}
                x={cell.x}
                y={cell.y}
                width="6"
                height="6"
                fill={cell.fill}
                fillOpacity={cell.opacity}
              />
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#mixed-pixel-backdrop-tile)" />
      </svg>
    </div>
  );
});
