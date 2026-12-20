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
  : { ...ARROWS, Control: "Ctrl", Escape: "Esc" };

export const MOD_KEY = IS_MAC ? "Meta" : "Control";

export const holdsMod = ({ metaKey, ctrlKey }: MouseEvent | KeyboardEvent) => (IS_MAC ? metaKey : ctrlKey);

export const keyLabel = (key: string) => LABELS[key] ?? (key.length === 1 ? key.toUpperCase() : key);

export const withMod = (key: string) => [keyLabel(MOD_KEY), key].join(IS_MAC ? "" : "+");
