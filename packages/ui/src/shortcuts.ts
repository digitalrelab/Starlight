import { createContext, type RefObject, use, useEffect, useEffectEvent } from "react";
import type { Shortcut } from "./kbd.tsx";

export interface ShortcutBinding {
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

const FLAGS = Object.entries(MODIFIERS);

const NAMED: Readonly<Record<string, string>> = { Space: " " };

const KEY_CONSUMERS =
  'input, textarea, select, [role="menu"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]';

export const ShortcutSurface = createContext<RefObject<Element | null>>({
  current: document.documentElement,
});

const layers = new Set<Layer>();

const matches = (shortcut: Shortcut, event: KeyboardEvent) => {
  const key = shortcut.find((token) => !(token in MODIFIERS));
  return (
    key !== undefined &&
    (NAMED[key] ?? key).toLowerCase() === event.key.toLowerCase() &&
    FLAGS.every(([token, flag]) => shortcut.includes(token) === event[flag])
  );
};

const consumesKeys = (target: EventTarget | null) =>
  target instanceof Element &&
  ((target instanceof HTMLElement && target.isContentEditable) || target.closest(KEY_CONSUMERS) !== null);

const reaches = (shortcut: Shortcut, event: KeyboardEvent) =>
  shortcut.some((token) => token !== "Shift" && token in MODIFIERS) || !consumesKeys(event.target);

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

export const useShortcuts = (bindings: ReadonlyArray<ShortcutBinding>, scope?: ShortcutScope) => {
  const handle = useEffectEvent((event: KeyboardEvent) => {
    const binding = bindings.find(({ shortcut }) => matches(shortcut, event) && reaches(shortcut, event));
    if (!binding) return false;
    event.preventDefault();
    binding.run?.();
    return true;
  });

  const surface = use(ShortcutSurface);
  const scopeElement = scope?.element;
  const page = scope ? (scope.page ?? false) : true;

  useEffect(() => {
    const element = scopeElement === undefined ? surface.current : scopeElement;
    if (!element) return;
    const layer: Layer = { element, page, handle: (event) => handle(event) };
    if (layers.size === 0) window.addEventListener("keydown", dispatch);
    layers.add(layer);
    return () => {
      layers.delete(layer);
      if (layers.size === 0) window.removeEventListener("keydown", dispatch);
    };
  }, [surface, scopeElement, page]);
};
