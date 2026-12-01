export const scaleMotion =
  "transition-[opacity,scale] data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0";

export const overlaySurfaces =
  "[--background-color-surface-control:var(--background-color-surface-overlay-raised)] [--background-color-surface-raised:var(--background-color-surface-overlay-raised)]";

export const popupSurface = `origin-(--transform-origin) rounded-lg bg-surface-overlay shadow-overlay outline-none ${overlaySurfaces} ${scaleMotion}`;
