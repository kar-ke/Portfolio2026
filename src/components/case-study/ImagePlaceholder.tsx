export function ImagePlaceholder({
  label,
  aspectClass = 'aspect-[16/10]',
  className = '',
  dataTestId,
}: {
  label: string;
  aspectClass?: string;
  className?: string;
  dataTestId?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      data-testid={dataTestId}
      className={[
        'w-full rounded-[22px] sm:rounded-[26px] bg-[#E5E5E7]',
        aspectClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    />
  );
}
