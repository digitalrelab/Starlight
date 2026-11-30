export const LABEL = "data-drag-label";
export const DRAGGING = "data-dragging";
export const SOURCE = "data-drag-source";
export const LANDING = "data-drag-landing";

export const dragLabel = { [LABEL]: "" };

export const draggedStyle =
  "transition-opacity in-data-dragging:aria-selected:opacity-40 data-drag-source:opacity-40 data-drag-landing:invisible";
