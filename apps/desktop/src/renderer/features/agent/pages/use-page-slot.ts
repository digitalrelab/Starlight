import type { PagePart } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useEffectEvent, useLayoutEffect, useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { mountPage } from "./page-frames.ts";

export const PAGE_UNAVAILABLE = "Can’t open this page";

interface Options {
  readonly expanded?: boolean;
  readonly onHeight?: (height: number) => void;
  readonly onEscape?: () => void;
}

export const usePageSlot = (
  chatId: string,
  page: PagePart | undefined,
  { expanded = false, onHeight, onEscape }: Options,
) => {
  const { queries } = useStarlight();
  const file = page?.state._tag === "Ready" ? page.state.file : null;
  const { data, isError } = useQuery(queries.chatFile(chatId, file));
  const [element, ref] = useState<HTMLElement | null>(null);
  const resized = useEffectEvent((height: number) => onHeight?.(height));
  const escaped = useEffectEvent(() => onEscape?.());
  const id = page?.id;
  const title = page?.title;
  const token = data?.token;

  useLayoutEffect(() => {
    if (!element || id === undefined || title === undefined || token === undefined) return;
    return mountPage(
      { id, title, token },
      { element, expanded, onHeight: (height) => resized(height), onEscape: () => escaped() },
    );
  }, [element, expanded, id, title, token]);

  return { ref, unavailable: isError };
};
