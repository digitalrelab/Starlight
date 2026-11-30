interface Props {
  readonly index: number;
}

export const ImageNumber = ({ index }: Props) => (
  <span
    aria-hidden
    className="pointer-events-none absolute bottom-1 left-1 min-w-4 rounded-sm bg-surface-overlay px-1 text-center text-xs text-default tabular-nums shadow-float"
  >
    {index + 1}
  </span>
);
