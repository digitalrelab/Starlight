import { ContextMenu, Menu } from "@starlight/ui";
import { type ReactNode, useRef, useState } from "react";
import type { EditCommand } from "#shared/edit-commands.ts";
import { runTextAction, TextActionItems, type TextContext, textContextAt } from "./text-actions.tsx";

const KIND = "data-menu-target";
const VALUE = "data-menu-target-value";
const MENU_OPEN = "data-menu-open";

export interface MenuTarget<Value> {
  readonly kind: string;
  readonly encode: (value: Value) => string;
  readonly decode: (text: string) => Value | null;
}

export type MenuTargetProps = Readonly<Record<typeof KIND | typeof VALUE, string>>;

export const menuTargetProps = <Value,>(
  { kind, encode }: MenuTarget<Value>,
  value: Value,
): MenuTargetProps => ({ [KIND]: kind, [VALUE]: encode(value) });

export interface MenuTargetItems {
  readonly kind: string;
  readonly itemsFor: (text: string) => ReactNode;
}

export const menuTargetItems = <Value,>(
  { kind, decode }: MenuTarget<Value>,
  render: (value: Value) => ReactNode,
): MenuTargetItems => ({
  kind,
  itemsFor: (text) => {
    const value = decode(text);
    return value === null ? null : render(value);
  },
});

const itemsAt = (eventTarget: EventTarget, targets: ReadonlyArray<MenuTargetItems>) => {
  const element = eventTarget instanceof Element ? eventTarget.closest(`[${KIND}]`) : null;
  const kind = element?.getAttribute(KIND);
  const items = targets.find((target) => target.kind === kind)?.itemsFor(element?.getAttribute(VALUE) ?? "");
  return element && items ? { element, items } : null;
};

interface Opened {
  readonly text: TextContext | null;
  readonly items: ReactNode;
}

interface Props {
  readonly targets: ReadonlyArray<MenuTargetItems>;
  readonly children: ReactNode;
}

export const TargetMenu = ({ targets, children }: Props) => {
  const [{ text, items }, setOpened] = useState<Opened>({ text: null, items: null });
  const marked = useRef<Element | null>(null);
  const picked = useRef<EditCommand | null>(null);
  const mark = (element: Element | null) => {
    marked.current?.removeAttribute(MENU_OPEN);
    element?.setAttribute(MENU_OPEN, "");
    marked.current = element;
  };
  return (
    <ContextMenu.Root
      onOpenChange={(open) => {
        if (!open) mark(null);
      }}
      onOpenChangeComplete={(open) => {
        const command = picked.current;
        picked.current = null;
        if (!open && text && command) runTextAction(text, command);
      }}
    >
      <ContextMenu.Trigger
        withinText
        render={<div className="contents" />}
        onContextMenu={(event) => {
          const found = itemsAt(event.target, targets);
          const context = textContextAt(event.target);
          if (!found && !context) {
            event.preventBaseUIHandler();
            return;
          }
          mark(found?.element ?? null);
          picked.current = null;
          setOpened({ text: context, items: found?.items ?? null });
        }}
      >
        {children}
      </ContextMenu.Trigger>
      <ContextMenu.Popup finalFocus={text?.editor ? () => text.editor : undefined}>
        {text ? (
          <TextActionItems
            context={text}
            onPick={(command) => {
              picked.current = command;
            }}
          />
        ) : null}
        {text && items ? <Menu.Separator /> : null}
        {items}
      </ContextMenu.Popup>
    </ContextMenu.Root>
  );
};
