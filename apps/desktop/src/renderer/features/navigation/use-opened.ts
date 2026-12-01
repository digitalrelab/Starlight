import { rootRouteId, useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { type OpenedItem, openedLink } from "./opened-item.ts";

export const useOpenedItem = () => useSearch({ from: rootRouteId, select: ({ opened }) => opened }) ?? null;

export const useOpenedFile = () =>
  useSearch({
    from: rootRouteId,
    select: ({ opened }) => (opened?._tag === "File" ? opened.ref : null),
  });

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
  const navigate = useNavigate();
  return () => {
    const { pageIndex, __TSR_index } = history.location.state;
    if (pageIndex !== undefined) return history.go(pageIndex - __TSR_index);
    void navigate({ to: ".", search: ({ opened: _opened, ...search }) => search, replace: true });
  };
};
