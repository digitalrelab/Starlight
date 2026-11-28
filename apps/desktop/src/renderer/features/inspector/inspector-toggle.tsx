import { PanelRightIcon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton } from "@starlight/ui";
import { defineStored, oneOf } from "#renderer/lib/storage.ts";
import { useStore } from "#renderer/lib/store.ts";

export const inspectorPreference = defineStored("inspector", oneOf(["open", "closed"]), "closed");

export const INSPECTOR_SHORTCUT = ["i"];

export const toggleInspector = () =>
  inspectorPreference.set(inspectorPreference.get() === "open" ? "closed" : "open");

export const InspectorToggle = () => (
  <IconButton
    label="Details"
    icon={PanelRightIcon}
    shortcut={INSPECTOR_SHORTCUT}
    aria-pressed={useStore(inspectorPreference) === "open"}
    onClick={toggleInspector}
  />
);
