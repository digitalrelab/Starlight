import { ArrowRight01Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { ContextMenu as BaseContextMenu, Menu as BaseMenu } from "@base-ui/react";
import { cn } from "cn";
import {
  type ComponentProps,
  createContext,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  use,
  useRef,
  useState,
} from "react";
import { Button } from "./button.tsx";
import { isEditable } from "./editable.ts";
import { type Glyph, Icon, renderGlyph } from "./icon.tsx";
import { listBody, listGroupLabel, listIndicator, listItem } from "./list.tsx";
import { useFullscreenElement } from "./fullscreen.ts";
import { popupSurface } from "./popup.ts";
import { PopupScope, renderScopedPositioner } from "./popup-scope.tsx";

const POSITIONING = { align: "start", sideOffset: 4, collisionPadding: 8 } as const;

interface Search {
  readonly placeholder: string;
  readonly empty: string;
}

interface Size {
  readonly width: number;
  readonly height: number;
}

interface FilterState {
  readonly search: Search | undefined;
  readonly query: string;
  readonly size: Size | null;
  readonly lock: (size: Size) => void;
}

const FilterContext = createContext<FilterState>({
  search: undefined,
  query: "",
  size: null,
  lock: () => {},
});

type Settle = (onOpenChangeComplete?: (open: boolean) => void) => (open: boolean) => void;

interface FilterProps {
  readonly search?: Search | undefined;
  readonly highlightsFirst?: boolean | undefined;
  readonly children: (settle: Settle) => ReactNode;
}

const Filter = ({ search, highlightsFirst, children }: FilterProps) => {
  const [query, setQuery] = useState("");
  const [size, setSize] = useState<Size | null>(null);
  const settle: Settle = (onOpenChangeComplete) => (open) => {
    if (!open) {
      setQuery("");
      setSize(null);
    }
    onOpenChangeComplete?.(open);
  };
  return (
    <BaseMenu.FilterProvider
      value={query}
      filter={search ? null : undefined}
      autoHighlight={highlightsFirst ? "always" : true}
      onValueChange={(value, { reason }) => {
        if (reason !== "popup-close") setQuery(value);
      }}
    >
      <FilterContext value={{ search, query, size, lock: (next) => setSize((current) => current ?? next) }}>
        {children(settle)}
      </FilterContext>
    </BaseMenu.FilterProvider>
  );
};

const lockedSize = ({ width, height }: Size) =>
  ({ minWidth: width, "--locked-height": `${height}px` }) as CSSProperties;

interface BodyProps {
  readonly finalFocus?: (() => HTMLElement | null | false) | undefined;
  readonly className?: string | undefined;
  readonly children: ReactNode | ((query: string) => ReactNode);
}

const Body = ({ finalFocus, className, children }: BodyProps) => {
  const filter = use(FilterContext);
  const popup = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const focusMoved = () =>
    document.activeElement !== document.body && !popup.current?.contains(document.activeElement);
  return (
    <BaseMenu.Popup
      ref={popup}
      finalFocus={finalFocus && (() => (focusMoved() ? false : finalFocus()))}
      className={cn(
        popupSurface,
        "group/popup flex max-h-(--available-height) min-w-48 flex-col overflow-hidden",
        className,
      )}
    >
      <BaseMenu.Input
        aria-label={filter.search?.placeholder ?? "Filter"}
        placeholder={filter.search?.placeholder ?? "Filter…"}
        onChange={() => {
          if (list.current)
            filter.lock({ width: list.current.offsetWidth, height: list.current.offsetHeight });
        }}
        className={cn(
          "h-10 shrink-0 border-b border-default bg-transparent px-3.5 outline-none placeholder:text-subtlest",
          !filter.search && filter.query === "" && "sr-only",
        )}
      />
      {filter.search ? null : (
        <BaseMenu.Empty className="px-3.5 py-2 text-subtlest">No matches</BaseMenu.Empty>
      )}
      <BaseMenu.List
        ref={list}
        style={filter.size ? lockedSize(filter.size) : undefined}
        data-filtering={filter.query === "" ? undefined : ""}
        className={cn(
          "group/list overflow-y-auto",
          listBody,
          filter.search && "group-data-[side=top]/popup:min-h-(--locked-height)",
        )}
      >
        {typeof children === "function" ? children(filter.query.trim()) : children}
        {filter.search ? (
          <p
            role="status"
            className="hidden min-h-8 items-center px-2 text-subtlest [:not(:has([role^=menuitem],[aria-busy]))>&]:flex"
          >
            {filter.query === "" ? filter.search.empty : "No matches"}
          </p>
        ) : null}
      </BaseMenu.List>
    </BaseMenu.Popup>
  );
};

interface RootProps
  extends ComponentProps<typeof BaseMenu.Root>, Pick<FilterProps, "search" | "highlightsFirst"> {}

const Root = ({ search, highlightsFirst, onOpenChangeComplete, ...props }: RootProps) => (
  <PopupScope open={props.open}>
    {(actionsRef) => (
      <Filter search={search} highlightsFirst={highlightsFirst}>
        {(settle) => (
          <BaseMenu.Root
            modal={false}
            onOpenChangeComplete={settle(onOpenChangeComplete)}
            {...props}
            actionsRef={actionsRef}
          />
        )}
      </Filter>
    )}
  </PopupScope>
);

interface SubmenuProps extends ComponentProps<typeof BaseMenu.SubmenuRoot> {
  readonly search?: Search | undefined;
}

const Submenu = ({ search, onOpenChangeComplete, ...props }: SubmenuProps) => (
  <Filter search={search}>
    {(settle) => <BaseMenu.SubmenuRoot onOpenChangeComplete={settle(onOpenChangeComplete)} {...props} />}
  </Filter>
);

interface PositionedProps {
  readonly align?: "start" | "end" | undefined;
  readonly children: ReactNode;
}

const Positioned = ({ align = POSITIONING.align, children }: PositionedProps) => (
  <BaseMenu.Portal container={useFullscreenElement()}>
    <BaseMenu.Positioner
      {...POSITIONING}
      render={renderScopedPositioner}
      align={align}
      className="z-overlay outline-none"
    >
      {children}
    </BaseMenu.Positioner>
  </BaseMenu.Portal>
);

interface PopupProps extends BodyProps, Pick<PositionedProps, "align"> {}

const Popup = ({ align, ...props }: PopupProps) => (
  <Positioned align={align}>
    <Body {...props} />
  </Positioned>
);

const Scroll = ({ children }: { readonly children: ReactNode }) => (
  <div tabIndex={-1} className={cn("-m-1.5 min-h-0 overflow-y-auto outline-none", listBody)}>
    {children}
  </div>
);

const keepKeys = (event: KeyboardEvent) => {
  if (event.key !== "Escape") event.stopPropagation();
};

interface PanelProps {
  readonly trigger: ReactElement;
  readonly children: ReactNode;
}

const Panel = ({ trigger, children }: PanelProps) => (
  <BaseMenu.SubmenuRoot>
    {trigger}
    <Positioned>
      <BaseMenu.Popup className={cn(popupSurface, "p-3")}>
        <div onKeyDown={keepKeys}>{children}</div>
      </BaseMenu.Popup>
    </Positioned>
  </BaseMenu.SubmenuRoot>
);

interface SubmitProps {
  readonly disabled: boolean;
  readonly children: ReactNode;
}

const Submit = ({ disabled, children }: SubmitProps) => (
  <BaseMenu.Item
    nativeButton
    disabled={disabled}
    render={<Button type="submit" intent="secondary" disabled={disabled} className="self-end" />}
  >
    {children}
  </BaseMenu.Item>
);

interface ItemProps extends Omit<ComponentProps<typeof BaseMenu.Item>, "className"> {
  readonly icon: Glyph | undefined;
}

const Item = ({ icon, children, ...props }: ItemProps) => (
  <BaseMenu.Item className={listItem} {...props}>
    {icon ? renderGlyph(icon) : null}
    {children}
  </BaseMenu.Item>
);

interface SubmenuTriggerProps extends Omit<ComponentProps<typeof BaseMenu.SubmenuTrigger>, "className"> {
  readonly icon: Glyph;
  readonly hint?: string | undefined;
}

const ARROW = <Icon icon={ArrowRight01Icon} size={14} />;

const SubmenuTrigger = ({ icon, hint, children, ...props }: SubmenuTriggerProps) => (
  <BaseMenu.SubmenuTrigger className={cn(listItem, "data-[popup-open]:bg-neutral")} {...props}>
    {renderGlyph(icon)}
    {children}
    <span className="ml-auto flex items-center gap-1 pl-4 text-subtlest">
      {hint}
      {ARROW}
    </span>
  </BaseMenu.SubmenuTrigger>
);

const GroupLabel = ({ children }: { readonly children: ReactNode }) => {
  const { search } = use(FilterContext);
  return (
    <BaseMenu.GroupLabel className={cn(listGroupLabel, !search && "group-data-[filtering]/list:hidden")}>
      {children}
    </BaseMenu.GroupLabel>
  );
};

interface RadioGroupProps<Value extends string> {
  readonly value: Value | null;
  readonly onValueChange: (value: Value) => void;
  readonly children: ReactNode;
}

const RadioGroup = <Value extends string>({ value, onValueChange, children }: RadioGroupProps<Value>) => (
  <BaseMenu.RadioGroup value={value} onValueChange={onValueChange}>
    {children}
  </BaseMenu.RadioGroup>
);

const CHECKABLE = cn(listItem, "data-[checked]:text-default");

const TICK = <Icon icon={Tick02Icon} />;

interface CheckableContentProps {
  readonly icon: Glyph | undefined;
  readonly children: ReactNode;
}

const CheckableContent = ({ icon, children }: CheckableContentProps) => (
  <span className="flex min-w-0 grow items-center gap-2">
    {icon ? renderGlyph(icon) : null}
    {children}
  </span>
);

interface RadioItemProps extends Omit<ComponentProps<typeof BaseMenu.RadioItem>, "className"> {
  readonly icon?: Glyph | undefined;
  readonly besideSubmenu?: boolean | undefined;
}

const RadioItem = ({ icon, besideSubmenu, children, ...props }: RadioItemProps) => (
  <BaseMenu.RadioItem className={CHECKABLE} {...props}>
    <CheckableContent icon={icon}>{children}</CheckableContent>
    <BaseMenu.RadioItemIndicator keepMounted className={listIndicator}>
      {TICK}
    </BaseMenu.RadioItemIndicator>
    {besideSubmenu ? <span className="invisible">{ARROW}</span> : null}
  </BaseMenu.RadioItem>
);

interface RadioSubmenuTriggerProps extends Omit<SubmenuTriggerProps, "hint"> {
  readonly checked: boolean;
}

const RadioSubmenuTrigger = ({ icon, checked, children, ...props }: RadioSubmenuTriggerProps) => (
  <BaseMenu.SubmenuTrigger
    role="menuitemradio"
    aria-checked={checked}
    data-checked={checked ? "" : undefined}
    className={cn(CHECKABLE, "data-[popup-open]:bg-neutral")}
    {...props}
  >
    <CheckableContent icon={icon}>{children}</CheckableContent>
    <span className={cn("text-subtle", !checked && "invisible")}>{TICK}</span>
    <span className="text-subtlest">{ARROW}</span>
  </BaseMenu.SubmenuTrigger>
);

interface CheckboxItemProps extends Omit<ComponentProps<typeof BaseMenu.CheckboxItem>, "className"> {
  readonly icon?: Glyph | undefined;
}

const CheckboxItem = ({ icon, children, ...props }: CheckboxItemProps) => (
  <BaseMenu.CheckboxItem className={CHECKABLE} {...props}>
    <CheckableContent icon={icon}>{children}</CheckableContent>
    <BaseMenu.CheckboxItemIndicator keepMounted className={listIndicator}>
      {TICK}
    </BaseMenu.CheckboxItemIndicator>
  </BaseMenu.CheckboxItem>
);

const PillItem = ({ icon, children, ...props }: CheckboxItemProps) => (
  <BaseMenu.CheckboxItem
    className={cn(
      "inline-flex h-6 items-center gap-1 rounded-full border border-default px-2 text-sm text-nowrap text-subtle outline-none select-none",
      "data-[checked]:border-selected data-[checked]:bg-selected data-[checked]:text-selected data-[highlighted]:bg-neutral",
    )}
    {...props}
  >
    {icon ? renderGlyph(icon) : null}
    {children}
  </BaseMenu.CheckboxItem>
);

const Pending = () => <div aria-busy className="h-8" />;

const Separator = () => (
  <BaseMenu.Separator className="-mx-1.5 my-1.5 border-t border-default group-data-[filtering]/list:hidden" />
);

const ContextRoot = ({ onOpenChangeComplete, ...props }: ComponentProps<typeof BaseContextMenu.Root>) => (
  <PopupScope>
    {(actionsRef) => (
      <Filter>
        {(settle) => (
          <BaseContextMenu.Root
            onOpenChangeComplete={settle(onOpenChangeComplete)}
            {...props}
            actionsRef={actionsRef}
          />
        )}
      </Filter>
    )}
  </PopupScope>
);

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

export const Menu = {
  Root,
  Trigger: BaseMenu.Trigger,
  Popup,
  Scroll,
  Item,
  Group: BaseMenu.Group,
  GroupLabel,
  RadioGroup,
  RadioItem,
  RadioSubmenuTrigger,
  CheckboxItem,
  PillItem,
  Pending,
  Separator,
  Submenu,
  SubmenuTrigger,
  Panel,
  Submit,
};
export const ContextMenu = { Root: ContextRoot, Trigger: ContextTrigger, Popup };
