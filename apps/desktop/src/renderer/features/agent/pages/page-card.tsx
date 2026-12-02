import type { PagePart } from "@starlight/client";
import { ExpandIcon } from "@starlight/icons";
import { cn, IconButton } from "@starlight/ui";
import { type ReactNode, useState } from "react";
import { SaveToProjectButton } from "#renderer/features/agent/save-to-project-button.tsx";
import { PageSlot } from "./page-slot.tsx";
import { PAGE_UNAVAILABLE, usePageSlot } from "./use-page-slot.ts";

const CREATING_HEIGHT = 320;

const measuredHeights = new Map<string, number>();

export type RenderPage = (page: PagePart) => ReactNode;

interface Props {
  readonly chatId: string;
  readonly projectId: string;
  readonly page: PagePart;
  readonly onOpen: (pageId: string) => void;
}

const PageCard = ({ chatId, projectId, page, onOpen }: Props) => {
  const { id, title, state } = page;
  const [measuredHeight, setMeasuredHeight] = useState(() => measuredHeights.get(id));
  const [showsDots, setShowsDots] = useState(state._tag === "Creating");
  const { ref, unavailable } = usePageSlot(chatId, page, {
    onHeight: (height) => {
      measuredHeights.set(id, height);
      setMeasuredHeight(height);
    },
  });
  if (state._tag === "Failed") return <p className="text-sm text-danger">{state.message}</p>;
  if (unavailable) return <p className="text-sm text-danger">{PAGE_UNAVAILABLE}</p>;
  const initialHeight = state._tag === "Ready" ? state.height : CREATING_HEIGHT;
  return (
    <section aria-label={title} aria-busy={state._tag === "Creating"} className="flex flex-col gap-2">
      <PageSlot
        ref={ref}
        className={cn(
          "relative rounded-lg",
          showsDots && "transition-[height] duration-300 motion-reduce:transition-none",
        )}
        style={{ height: measuredHeight ?? initialHeight }}
        showsDots={showsDots}
        onReveal={() => setShowsDots(false)}
      />
      {state._tag === "Ready" ? (
        <div role="group" aria-label="Page actions" className="-ml-1 flex h-control-sm gap-1">
          <IconButton size="sm" icon={ExpandIcon} label="Expand" onClick={() => onOpen(id)} />
          <SaveToProjectButton
            size="sm"
            chatId={chatId}
            projectId={projectId}
            file={state.file}
            kind="page"
            name={title}
          />
        </div>
      ) : (
        <p className="h-control-sm truncate chat-step-text">
          <span className="shimmer-text">Creating {title}…</span>
        </p>
      )}
    </section>
  );
};

export const pageCards =
  (chatId: string, projectId: string, onOpen: (pageId: string) => void): RenderPage =>
  (page) => <PageCard key={page.id} chatId={chatId} projectId={projectId} page={page} onOpen={onOpen} />;
