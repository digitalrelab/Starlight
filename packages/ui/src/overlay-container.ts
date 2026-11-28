import { createContext, use } from "react";

export const OverlayContainer = createContext<HTMLElement | undefined>(undefined);

export const useOverlayContainer = () => use(OverlayContainer);
