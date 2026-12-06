import { memo } from 'react';

export type PlaygroundArtifactKind = 'type-specimen' | 'surface-tokens';

interface PlaygroundVisualArtifactProps {
  kind: PlaygroundArtifactKind;
  expanded?: boolean;
}

/**
 * High-craft inline Swiss visual design artifacts rendered natively as vector/typographic
 * showcase pieces inside the Playground gallery and lightbox.
 */
export const PlaygroundVisualArtifact = memo(function PlaygroundVisualArtifact({
  kind,
  expanded = false,
}: PlaygroundVisualArtifactProps) {
  if (kind === 'type-specimen') {
    return (
      <div className="relative h-full w-full overflow-hidden bg-[#F4F3EE] text-[#111111] select-none flex flex-col justify-between p-5 sm:p-6">
        {/* Fine architectural baseline grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.42]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(17,17,17,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(17,17,17,0.06) 1px, transparent 1px)',
            backgroundSize: expanded ? '32px 32px' : '22px 22px',
          }}
        />

        <div className="relative z-10 flex items-center justify-between text-[10px] sm:text-label font-mono text-[#6E6E73]">
          <span>SPECIMEN 01</span>
          <span>OPTICAL SCALE</span>
        </div>

        <div className="relative z-10 my-auto py-3">
          <div className="flex items-baseline justify-between border-b border-black/[0.12] pb-2">
            <span
              className={[
                'font-bold tracking-[-0.05em] leading-[0.88] text-[#111111]',
                expanded ? 'text-[108px] sm:text-[136px]' : 'text-[68px] sm:text-[76px]',
              ].join(' ')}
            >
              Aa
            </span>
            <span
              className={[
                'font-serif italic text-[#326ED6] leading-none',
                expanded ? 'text-[56px] sm:text-[72px]' : 'text-[34px] sm:text-[40px]',
              ].join(' ')}
            >
              &amp;
            </span>
          </div>

          <div className="mt-3 flex items-center justify-between text-label text-[#424245] font-medium">
            <span>Satoshi Bold / Playfair</span>
            <span className="font-mono text-[10px] text-[#6E6E73] tabular-nums">
              -0.045em
            </span>
          </div>
        </div>

        <div className="relative z-10 pt-2.5 border-t border-black/[0.08] flex items-center justify-between text-[10px] font-mono text-[#6E6E73]">
          <span>120 / 108 PX</span>
          <span>2025 STUDY</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#F7F7F5] text-[#111111] select-none flex flex-col justify-between p-5 sm:p-6">
      <div className="flex items-center justify-between text-[10px] sm:text-label font-mono text-[#6E6E73]">
        <span>SURFACE TOKENS</span>
        <span>LIGHT MODE</span>
      </div>

      <div className="my-auto py-4 space-y-2.5">
        {[
          { name: 'Alabaster', hex: '#FCFCFB', bg: '#FCFCFB', border: true, dark: false },
          { name: 'Warm Stone', hex: '#ECEAE4', bg: '#ECEAE4', border: false, dark: false },
          { name: 'Cobalt Signal', hex: '#326ED6', bg: '#326ED6', border: false, dark: true },
          { name: 'Ink Graphite', hex: '#111111', bg: '#111111', border: false, dark: true },
        ].map((swatch) => (
          <div
            key={swatch.hex}
            className={[
              'flex items-center justify-between rounded-[11px] px-3.5',
              expanded ? 'py-3.5' : 'py-2.5',
              swatch.border ? 'ring-1 ring-black/[0.09]' : '',
            ].join(' ')}
            style={{ backgroundColor: swatch.bg }}
          >
            <span
              className={[
                'text-label font-semibold',
                swatch.dark ? 'text-white' : 'text-[#111111]',
              ].join(' ')}
            >
              {swatch.name}
            </span>
            <span
              className={[
                'font-mono text-[10.5px] tabular-nums',
                swatch.dark ? 'text-white/75' : 'text-[#6E6E73]',
              ].join(' ')}
            >
              {swatch.hex}
            </span>
          </div>
        ))}
      </div>

      <div className="pt-2.5 border-t border-black/[0.08] flex items-center justify-between text-[10px] font-mono text-[#6E6E73]">
        <span>60 · 30 · 10 RATIO</span>
        <span>AA 4.5:1+</span>
      </div>
    </div>
  );
});
