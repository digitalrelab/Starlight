export const scaleMotion =
  "transition-[opacity,scale] data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0";

export const overlaySurface = `bg-surface-overlay shadow-overlay outline-none [--background-color-surface-control:var(--background-color-surface-overlay-raised)] [--background-color-surface-raised:var(--background-color-surface-overlay-raised)] ${scaleMotion}`;

export const popupSurface = `origin-(--transform-origin) rounded-lg ${overlaySurface}`;

export const popupHeightCap = "max-h-[min(28rem,var(--available-height))]";
