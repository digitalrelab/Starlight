export const LABEL = "data-drag-label";
export const DRAGGING = "data-dragging";
export const SOURCE = "data-drag-source";
export const LANDING = "data-drag-landing";
export const OVER = "data-drop-over";

export const dragLabel = { [LABEL]: "" };

export const draggedStyle =
  "transition-opacity in-data-dragging:aria-selected:opacity-40 data-drag-source:opacity-40 data-drag-landing:invisible";

export const dropTargetStyle = "data-drop-over:ring-2 data-drop-over:ring-selected data-drop-over:ring-inset";

export const columnTargetStyle =
  "data-drop-over:border-selected data-drop-over:ring-1 data-drop-over:ring-selected";
