import { entryKey } from "@starlight/client";
import { rootRouteId, useNavigate, useRouter, useRouterState, useSearch } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { type OpenedItem, openedLink, pageHref } from "./opened-item.ts";

export const useOpenedItem = () => useSearch({ from: rootRouteId, select: ({ opened }) => opened }) ?? null;

export const useOpenedFile = () =>
  useSearch({
    from: rootRouteId,
    select: ({ opened }) => (opened?._tag === "File" ? opened.ref : null),
  });

export const useIsComposing = () => {
  const file = useOpenedFile();
  const composing = useRouterState({ select: ({ location }) => location.state.composing });
  return file !== null && composing === entryKey(file);
};

export const useOpenItem = () => {
  const navigate = useNavigate();
  return (item: OpenedItem) => void navigate(openedLink(item));
};

export const useShowItem = () => {
  const navigate = useNavigate();
  return (item: OpenedItem) => void navigate({ ...openedLink(item), replace: true, state: true });
};

export const useCloseItem = () => {
  const { history } = useRouter();
  const isClosing = useRef(false);
  useEffect(
    () =>
      history.subscribe(() => {
        isClosing.current = false;
      }),
    [history],
  );
  return () => {
    const { href, state } = history.location;
    const page = pageHref(href);
    if (isClosing.current || page === href) return;
    if (state.pageIndex === undefined) return history.replace(page);
    isClosing.current = true;
    history.go(state.pageIndex - state.__TSR_index);
  };
};
