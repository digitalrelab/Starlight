import { ArrowExpand01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { fitPageHeight, type ShownPage } from "@starlight/client";
import { useStore } from "@starlight/store";
import { IconButton } from "@starlight/ui";
import type { ReactNode } from "react";
import { pageHeight } from "./page-frames.ts";
import { PageSlot } from "./page-slot.tsx";
import { ReloadPageButton } from "./reload-page-button.tsx";
import { usePageSlot } from "./use-page-slot.ts";

export type RenderPage = (page: ShownPage) => ReactNode;

interface Props {
  readonly chatId: string;
  readonly page: ShownPage;
  readonly onOpen: (pageId: string) => void;
}

const PageCard = ({ chatId, page, onOpen }: Props) => {
  const measured = pageHeight(page.id);
  const height = useStore(measured) ?? fitPageHeight(page.height);
  const { ref, unavailable } = usePageSlot(chatId, page, { onHeight: measured.set });
  if (unavailable) return <p className="text-sm text-danger">Can’t open this page</p>;
  return (
    <section aria-label={page.title} className="flex flex-col gap-2">
      <PageSlot ref={ref} className="relative rounded-lg" style={{ height }} />
      <div role="group" aria-label="Page actions" className="-ml-1 flex h-control-sm gap-1">
        <IconButton size="sm" icon={ArrowExpand01Icon} label="Expand" onClick={() => onOpen(page.id)} />
        <ReloadPageButton size="sm" pageId={page.id} />
      </div>
    </section>
  );
};

export const pageCards =
  (chatId: string, onOpen: (pageId: string) => void): RenderPage =>
  (page) => <PageCard chatId={chatId} page={page} onOpen={onOpen} />;
