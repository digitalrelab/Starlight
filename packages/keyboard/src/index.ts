const IS_MAC = navigator.platform.startsWith("Mac");

const ARROWS = { ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑" };

const LABELS: Readonly<Record<string, string>> = IS_MAC
  ? {
      ...ARROWS,
      Alt: "⌥",
      Backspace: "⌫",
      Control: "⌃",
      Enter: "↵",
      Escape: "esc",
      Meta: "⌘",
      Shift: "⇧",
      Space: "space",
      Tab: "⇥",
    }
  : {
      ...ARROWS,
      Alt: "Alt",
      Backspace: "Backspace",
      Control: "Ctrl",
      Enter: "Enter",
      Escape: "Esc",
      Meta: "Win",
      Shift: "Shift",
      Space: "Space",
      Tab: "Tab",
    };

export const MOD_KEY = IS_MAC ? "Meta" : "Control";

export const holdsMod = ({ metaKey, ctrlKey }: MouseEvent | KeyboardEvent) => (IS_MAC ? metaKey : ctrlKey);

export const keyLabel = (key: string) => LABELS[key] ?? key.toUpperCase();

export const withMod = (key: string) => `${keyLabel(MOD_KEY)}${IS_MAC ? "" : "+"}${key}`;
