import { useEffect, useEffectEvent } from "react";
import type { Shortcut } from "./kbd.tsx";

export interface Binding {
  readonly shortcut: Shortcut;
  readonly run: (() => void) | undefined;
}

export interface ShortcutScope {
  readonly element: Element | null;
  readonly page?: boolean;
}

interface Layer {
  readonly element: Element;
  readonly page: boolean;
  readonly handle: (event: KeyboardEvent) => boolean;
}

const MODIFIERS = {
  Alt: "altKey",
  Control: "ctrlKey",
  Meta: "metaKey",
  Shift: "shiftKey",
} as const satisfies Record<string, keyof KeyboardEvent>;

const COMMANDS: ReadonlyArray<string> = ["Alt", "Control", "Meta"];

const NAMED: Readonly<Record<string, string>> = { Space: " " };

const TYPING =
  'input, textarea, select, [role="menu"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]';

const layers = new Set<Layer>();

const matches = (shortcut: Shortcut, event: KeyboardEvent) => {
  const key = shortcut.find((token) => !(token in MODIFIERS));
  return (
    key !== undefined &&
    (NAMED[key] ?? key).toLowerCase() === event.key.toLowerCase() &&
    Object.entries(MODIFIERS).every(([token, flag]) => shortcut.includes(token) === event[flag])
  );
};

const isTyping = (target: EventTarget | null) =>
  target instanceof Element &&
  ((target instanceof HTMLElement && target.isContentEditable) || target.closest(TYPING) !== null);

const reaches = (shortcut: Shortcut, event: KeyboardEvent) =>
  shortcut.some((token) => COMMANDS.includes(token)) || !isTyping(event.target);

const innermostFirst = (a: Layer, b: Layer) =>
  a.element === b.element ? 0 : a.element.contains(b.element) ? 1 : -1;

const dispatch = (event: KeyboardEvent) => {
  const { target } = event;
  if (event.defaultPrevented || event.isComposing || !(target instanceof Node)) return;
  const all = [...layers];
  const within = all.filter(({ element }) => element.contains(target)).sort(innermostFirst);
  const below = all.filter(({ element, page }) => page && element !== target && target.contains(element));
  for (const layer of [...within, ...below]) if (layer.handle(event)) return;
};

export const useShortcuts = (bindings: ReadonlyArray<Binding>, scope?: ShortcutScope) => {
  const handle = useEffectEvent((event: KeyboardEvent) => {
    const run = bindings.find(
      (binding) => binding.run && matches(binding.shortcut, event) && reaches(binding.shortcut, event),
    )?.run;
    if (!run) return false;
    event.preventDefault();
    run();
    return true;
  });

  const element = scope ? scope.element : document.documentElement;
  const page = scope?.page ?? false;

  useEffect(() => {
    if (!element) return;
    const layer: Layer = { element, page, handle: (event) => handle(event) };
    if (layers.size === 0) window.addEventListener("keydown", dispatch);
    layers.add(layer);
    return () => {
      layers.delete(layer);
      if (layers.size === 0) window.removeEventListener("keydown", dispatch);
    };
  }, [element, page]);
};
