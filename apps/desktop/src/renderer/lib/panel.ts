import { type Store, useStore } from "@starlight/store";
import { defineStored, oneOf } from "./storage.ts";

export type Panel = Store<"open" | "closed">;

export const definePanel = (name: string): Panel => defineStored(name, oneOf(["open", "closed"]), "open");

export const togglePanel = (panel: Panel) => panel.set(panel.get() === "open" ? "closed" : "open");

export const usePanel = (panel: Panel) => ({
  open: useStore(panel) === "open",
  onOpenChange: (open: boolean) => panel.set(open ? "open" : "closed"),
});
