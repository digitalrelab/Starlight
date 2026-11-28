import { cn, FindBar, ScrollArea, type Tally } from "@starlight/ui";
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { Controls } from "./controls.tsx";
import { createEngine, type PdfEngine, type PdfPosition, type PdfStatus } from "./engine.ts";
import { Unlock } from "./unlock.tsx";
import { useFind } from "./use-find.ts";

const focus = ({ current }: RefObject<HTMLElement | null>) => current?.focus({ preventScroll: true });

interface Props {
  readonly url: string;
  readonly assetsUrl: string;
  readonly failure?: ReactNode;
  readonly className?: string;
}

export const PdfViewer = ({ url, assetsUrl, failure = "This file can’t be opened", className }: Props) => {
  const container = useRef<HTMLDivElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const engine = useRef<PdfEngine>(null);
  const [status, setStatus] = useState<PdfStatus>({ kind: "loading" });
  const [position, setPosition] = useState<PdfPosition | null>(null);
  const [tally, setTally] = useState<Tally>();
  const isReady = status.kind === "ready";
  const finding = useFind({ engine, enabled: isReady, tally, onClose: () => focus(container) });

  useEffect(() => {
    if (!container.current || !pages.current) return;
    const created = createEngine({
      container: container.current,
      pages: pages.current,
      onStatus: setStatus,
      onPosition: setPosition,
      onTally: setTally,
    });
    engine.current = created;
    return () => {
      engine.current = null;
      created.destroy();
    };
  }, []);

  useEffect(() => engine.current?.open({ url, assetsUrl }), [url, assetsUrl]);

  useEffect(() => {
    if (isReady && document.activeElement?.contains(container.current)) focus(container);
  }, [isReady]);

  return (
    <div
      className={cn("relative isolate overflow-hidden bg-surface-sunken", className)}
      onKeyDown={(event) => {
        if (!finding.open || event.key !== "Escape") return;
        event.stopPropagation();
        finding.close();
      }}
    >
      {isReady ? <FindBar finding={finding} /> : null}
      <ScrollArea
        ref={container}
        orientation="both"
        className="h-full"
        viewportClassName="absolute inset-0 mask-none"
      >
        <div ref={pages} className="pdf-pages" />
      </ScrollArea>
      {isReady && position ? (
        <Controls
          {...position}
          onGoToPage={(page) => engine.current?.goToPage(page)}
          onDismiss={() => focus(container)}
          onZoomIn={() => engine.current?.zoomIn()}
          onZoomOut={() => engine.current?.zoomOut()}
          onZoomToFit={() => engine.current?.zoomToFit()}
        />
      ) : null}
      {status.kind === "locked" || status.kind === "failed" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface-raised text-subtle">
          {status.kind === "locked" ? (
            <Unlock rejected={status.rejected} onUnlock={status.unlock} />
          ) : (
            failure
          )}
        </div>
      ) : null}
    </div>
  );
};
