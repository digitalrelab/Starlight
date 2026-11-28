import { Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { ContextMenu as BaseContextMenu, Menu as BaseMenu } from "@base-ui/react";
import { cn } from "cn";
import { type ComponentProps, createContext, type ReactNode, use, useRef, useState } from "react";
import { isEditable } from "./editable.ts";
import { type Glyph, Icon, renderGlyph } from "./icon.tsx";
import { listBody, listGroupLabel, listItem } from "./list.tsx";
import { useFullscreenElement } from "./fullscreen.ts";
import { popupSurface } from "./popup.ts";
import { OpenPopup, PopupActions } from "./popups.ts";

const POSITIONING = { align: "start", sideOffset: 4, collisionPadding: 8 } as const;

interface FilterState {
  readonly query: string;
  readonly width: number | null;
  readonly lock: (width: number) => void;
}

const FilterContext = createContext<FilterState>({ query: "", width: null, lock: () => {} });

type Settle = (onOpenChangeComplete?: (open: boolean) => void) => (open: boolean) => void;

const Filter = ({ children }: { readonly children: (settle: Settle) => ReactNode }) => {
  const [query, setQuery] = useState("");
  const [width, setWidth] = useState<number | null>(null);
  const settle: Settle = (onOpenChangeComplete) => (open) => {
    if (!open) {
      setQuery("");
      setWidth(null);
    }
    onOpenChangeComplete?.(open);
  };
  return (
    <BaseMenu.FilterProvider
      value={query}
      autoHighlight
      onValueChange={(value, { reason }) => {
        if (reason !== "popup-close") setQuery(value);
      }}
    >
      <FilterContext value={{ query, width, lock: (next) => setWidth((current) => current ?? next) }}>
        {children(settle)}
      </FilterContext>
    </BaseMenu.FilterProvider>
  );
};

interface BodyProps {
  readonly finalFocus?: (() => HTMLElement | null) | undefined;
  readonly children: ReactNode;
}

const Body = ({ finalFocus, children }: BodyProps) => {
  const filter = use(FilterContext);
  const popup = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const focusMoved = () =>
    document.activeElement !== document.body && !popup.current?.contains(document.activeElement);
  return (
    <BaseMenu.Popup
      ref={popup}
      finalFocus={finalFocus && (() => (focusMoved() ? false : finalFocus()))}
      className={cn(popupSurface, "flex max-h-(--available-height) min-w-48 flex-col overflow-hidden")}
    >
      <OpenPopup />
      <BaseMenu.Input
        aria-label="Filter"
        placeholder="Filter…"
        onChange={() => list.current && filter.lock(list.current.offsetWidth)}
        className={cn(
          "h-10 shrink-0 border-b border-default bg-transparent px-3.5 outline-none placeholder:text-subtlest",
          filter.query === "" && "sr-only",
        )}
      />
      <BaseMenu.Empty className="px-3.5 py-2 text-subtlest">No matches</BaseMenu.Empty>
      <BaseMenu.List
        ref={list}
        style={{ minWidth: filter.width ?? undefined }}
        data-filtering={filter.query === "" ? undefined : ""}
        className={cn("group/list", listBody)}
      >
        {children}
      </BaseMenu.List>
    </BaseMenu.Popup>
  );
};

const Root = ({ onOpenChangeComplete, ...props }: ComponentProps<typeof BaseMenu.Root>) => {
  const actions = useRef<BaseMenu.Root.Actions>(null);
  return (
    <PopupActions value={actions}>
      <Filter>
        {(settle) => (
          <BaseMenu.Root
            modal={false}
            actionsRef={actions}
            onOpenChangeComplete={settle(onOpenChangeComplete)}
            {...props}
          />
        )}
      </Filter>
    </PopupActions>
  );
};

const Popup = ({ finalFocus, children }: BodyProps) => (
  <BaseMenu.Portal container={useFullscreenElement()}>
    <BaseMenu.Positioner {...POSITIONING} className="z-overlay outline-none">
      <Body finalFocus={finalFocus}>{children}</Body>
    </BaseMenu.Positioner>
  </BaseMenu.Portal>
);

interface ItemProps extends Omit<ComponentProps<typeof BaseMenu.Item>, "className"> {
  readonly icon: Glyph;
}

const Item = ({ icon, children, ...props }: ItemProps) => (
  <BaseMenu.Item className={listItem} {...props}>
    {renderGlyph(icon)}
    {children}
  </BaseMenu.Item>
);

const GroupLabel = ({ children }: { readonly children: ReactNode }) => (
  <BaseMenu.GroupLabel className={cn(listGroupLabel, "group-data-[filtering]/list:hidden")}>
    {children}
  </BaseMenu.GroupLabel>
);

interface RadioGroupProps<Value extends string> {
  readonly value: Value;
  readonly onValueChange: (value: Value) => void;
  readonly children: ReactNode;
}

const RadioGroup = <Value extends string>({ value, onValueChange, children }: RadioGroupProps<Value>) => (
  <BaseMenu.RadioGroup value={value} onValueChange={onValueChange}>
    {children}
  </BaseMenu.RadioGroup>
);

const CHECKABLE = cn(listItem, "data-[checked]:text-default");

const INDICATOR = "ml-auto pl-4 text-subtle";

const TICK = <Icon icon={Tick02Icon} />;

interface RadioItemProps extends Omit<ComponentProps<typeof BaseMenu.RadioItem>, "className"> {
  readonly icon?: Glyph;
}

const RadioItem = ({ icon, children, ...props }: RadioItemProps) => (
  <BaseMenu.RadioItem className={CHECKABLE} {...props}>
    {icon ? renderGlyph(icon) : null}
    {children}
    <BaseMenu.RadioItemIndicator className={INDICATOR}>{TICK}</BaseMenu.RadioItemIndicator>
  </BaseMenu.RadioItem>
);

interface CheckboxItemProps extends Omit<ComponentProps<typeof BaseMenu.CheckboxItem>, "className"> {
  readonly icon?: Glyph;
}

const CheckboxItem = ({ icon, children, ...props }: CheckboxItemProps) => (
  <BaseMenu.CheckboxItem className={CHECKABLE} {...props}>
    {icon ? renderGlyph(icon) : null}
    {children}
    <BaseMenu.CheckboxItemIndicator className={INDICATOR}>{TICK}</BaseMenu.CheckboxItemIndicator>
  </BaseMenu.CheckboxItem>
);

const Separator = () => (
  <BaseMenu.Separator className="-mx-1.5 my-1.5 border-t border-default group-data-[filtering]/list:hidden" />
);

const ContextRoot = ({ onOpenChangeComplete, ...props }: ComponentProps<typeof BaseContextMenu.Root>) => {
  const actions = useRef<BaseContextMenu.Root.Actions>(null);
  return (
    <PopupActions value={actions}>
      <Filter>
        {(settle) => (
          <BaseContextMenu.Root
            actionsRef={actions}
            onOpenChangeComplete={settle(onOpenChangeComplete)}
            {...props}
          />
        )}
      </Filter>
    </PopupActions>
  );
};

const ContextTrigger = ({ onContextMenu, ...props }: ComponentProps<typeof BaseContextMenu.Trigger>) => (
  <BaseContextMenu.Trigger
    onContextMenu={(event) => {
      if (isEditable(event.target)) {
        event.preventBaseUIHandler();
        return;
      }
      onContextMenu?.(event);
    }}
    {...props}
  />
);

const ContextPopup = ({ finalFocus, children }: BodyProps) => (
  <BaseContextMenu.Portal container={useFullscreenElement()}>
    <BaseContextMenu.Positioner {...POSITIONING} className="z-overlay outline-none">
      <Body finalFocus={finalFocus}>{children}</Body>
    </BaseContextMenu.Positioner>
  </BaseContextMenu.Portal>
);

export const Menu = {
  Root,
  Trigger: BaseMenu.Trigger,
  Popup,
  Item,
  Group: BaseMenu.Group,
  GroupLabel,
  RadioGroup,
  RadioItem,
  CheckboxItem,
  Separator,
};
export const ContextMenu = { Root: ContextRoot, Trigger: ContextTrigger, Popup: ContextPopup };
