import { PanelRightIcon } from "@hugeicons-pro/core-stroke-rounded";
import { IconButton, useShortcuts } from "@starlight/ui";
import { definePanel, togglePanel, usePanel } from "#renderer/lib/panel.ts";

export const inspectorPanel = definePanel("inspector");

const INSPECTOR_SHORTCUT = ["i"];

const toggleInspector = () => togglePanel(inspectorPanel);

export const InspectorToggle = () => {
  useShortcuts([{ shortcut: INSPECTOR_SHORTCUT, run: toggleInspector }]);
  return (
    <IconButton
      label="Details"
      icon={PanelRightIcon}
      shortcut={INSPECTOR_SHORTCUT}
      aria-pressed={usePanel(inspectorPanel).open}
      onClick={toggleInspector}
    />
  );
};
