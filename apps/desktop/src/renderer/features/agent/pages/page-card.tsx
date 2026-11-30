import { ArrowExpand01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { fitPageHeight, type ShownPage } from "@starlight/client";
import { IconButton } from "@starlight/ui";
import { type ReactNode, useState } from "react";
import { PageSlot } from "./page-slot.tsx";
import { ReloadPageButton } from "./reload-page-button.tsx";
import { usePageSlot } from "./use-page-slot.ts";

const measured = new Map<string, number>();

export type RenderPage = (page: ShownPage) => ReactNode;

interface Props {
  readonly chatId: string;
  readonly page: ShownPage;
  readonly onOpen: (pageId: string) => void;
}

const PageCard = ({ chatId, page, onOpen }: Props) => {
  const [height, setHeight] = useState(() => measured.get(page.id) ?? fitPageHeight(page.height));
  const { ref, unavailable } = usePageSlot(chatId, page, {
    onHeight: (next) => {
      measured.set(page.id, next);
      setHeight(next);
    },
  });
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
