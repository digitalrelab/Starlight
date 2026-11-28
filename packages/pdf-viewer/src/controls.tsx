import { Add01Icon, MinusSignIcon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, IconButton, Tooltip, useShortcuts } from "@starlight/ui";
import { useState } from "react";
import type { PdfPosition } from "./engine.ts";

const ZOOM_IN_SHORTCUT = ["="];
const ZOOM_OUT_SHORTCUT = ["-"];
const ZOOM_TO_FIT_SHORTCUT = ["0"];

interface PageFieldProps {
  readonly page: number;
  readonly pageCount: number;
  readonly onGoToPage: (page: number) => void;
  readonly onDismiss: () => void;
}

const PageField = ({ page, pageCount, onGoToPage, onDismiss }: PageFieldProps) => {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      aria-label="Page"
      inputMode="numeric"
      value={draft ?? page}
      style={{ width: `calc(${String(pageCount).length}ch + 1rem)` }}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.currentTarget.value.replace(/\D/g, ""))}
      onBlur={(event) => {
        const next = Number(event.currentTarget.value);
        setDraft(null);
        if (next > 0 && next !== page) onGoToPage(next);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== "Escape") return;
        event.stopPropagation();
        if (event.key === "Escape") event.currentTarget.value = String(page);
        onDismiss();
      }}
      className="h-6 rounded-md bg-neutral text-center outline-none focus-ring"
    />
  );
};

interface ControlsProps extends PdfPosition, Pick<PageFieldProps, "onGoToPage" | "onDismiss"> {
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onZoomToFit: () => void;
}

export const Controls = ({
  page,
  pageCount,
  scale,
  onGoToPage,
  onDismiss,
  onZoomIn,
  onZoomOut,
  onZoomToFit,
}: ControlsProps) => {
  useShortcuts([
    { shortcut: ZOOM_IN_SHORTCUT, run: onZoomIn },
    { shortcut: ZOOM_OUT_SHORTCUT, run: onZoomOut },
    { shortcut: ZOOM_TO_FIT_SHORTCUT, run: onZoomToFit },
  ]);
  return (
    <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-default bg-surface-overlay p-1.5 whitespace-nowrap text-subtle tabular-nums shadow-overlay">
      <span className="flex items-center gap-1.5 px-1.5">
        <PageField page={page} pageCount={pageCount} onGoToPage={onGoToPage} onDismiss={onDismiss} />
        of {pageCount}
      </span>
      <span aria-hidden className="mx-1 h-5 border-l border-default" />
      <IconButton label="Zoom out" icon={MinusSignIcon} shortcut={ZOOM_OUT_SHORTCUT} onClick={onZoomOut} />
      <Tooltip label="Zoom to fit" shortcut={ZOOM_TO_FIT_SHORTCUT}>
        <Button onClick={onZoomToFit} className="w-14 justify-center px-0">
          {Math.round(scale * 100)}%
        </Button>
      </Tooltip>
      <IconButton label="Zoom in" icon={Add01Icon} shortcut={ZOOM_IN_SHORTCUT} onClick={onZoomIn} />
    </div>
  );
};
