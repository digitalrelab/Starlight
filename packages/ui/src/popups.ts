import type { Menu } from "@base-ui/react";
import { createContext, type RefObject, use, useLayoutEffect } from "react";

type Actions = RefObject<Menu.Root.Actions | null>;

export const PopupActions = createContext<Actions>({ current: null });

const openPopups = new Set<Actions>();

export const closePopups = () => {
  for (const actions of openPopups) actions.current?.close();
};

export const OpenPopup = () => {
  const actions = use(PopupActions);
  useLayoutEffect(() => {
    openPopups.add(actions);
    return () => {
      openPopups.delete(actions);
    };
  }, [actions]);
  return null;
};
