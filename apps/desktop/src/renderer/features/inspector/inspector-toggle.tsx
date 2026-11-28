import { PanelRightIcon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton } from "@starlight/ui";
import { definePanel, usePanel } from "#renderer/lib/panel.ts";

export const inspectorPanel = definePanel("inspector");

export const INSPECTOR_SHORTCUT = ["i"];

export const toggleInspector = () => inspectorPanel.set(inspectorPanel.get() === "open" ? "closed" : "open");

export const InspectorToggle = () => (
  <IconButton
    label="Details"
    icon={PanelRightIcon}
    shortcut={INSPECTOR_SHORTCUT}
    aria-pressed={usePanel(inspectorPanel).open}
    onClick={toggleInspector}
  />
);
