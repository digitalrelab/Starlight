import { ArrowDown01Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Select as BaseSelect } from "@base-ui/react";
import type { ReactElement, ReactNode } from "react";
import { cn } from "cn";
import { Icon } from "./icon.tsx";
import { useFullscreenElement } from "./fullscreen.ts";
import { renderGuardedPopup } from "./guarded-popup.tsx";
import { listIndicator } from "./list.tsx";
import { popupSurface } from "./popup.ts";
import { PopupScope, renderScopedPositioner } from "./popup-scope.tsx";

interface RootProps<Value extends string> {
  readonly value: Value;
  readonly onValueChange: (value: Value) => void;
  readonly children: ReactNode;
}

const Root = <Value extends string>({ value, onValueChange, children }: RootProps<Value>) => (
  <PopupScope>
    {(actionsRef) => (
      <BaseSelect.Root<Value>
        actionsRef={actionsRef}
        value={value}
        onValueChange={(next) => next !== null && onValueChange(next)}
      >
        {children}
      </BaseSelect.Root>
    )}
  </PopupScope>
);

interface TriggerProps {
  readonly id?: string;
  readonly render: ReactElement;
  readonly children: ReactNode;
}

const Trigger = ({ id, render, children }: TriggerProps) => (
  <BaseSelect.Trigger id={id} render={render}>
    <BaseSelect.Value className="flex items-center">{children}</BaseSelect.Value>
    <Icon icon={ArrowDown01Icon} size={14} className="ml-1 text-subtlest" />
  </BaseSelect.Trigger>
);

const Popup = ({ children }: { readonly children: ReactNode }) => (
  <BaseSelect.Portal container={useFullscreenElement()}>
    <BaseSelect.Positioner render={renderScopedPositioner} className="z-overlay outline-none">
      <BaseSelect.Popup render={renderGuardedPopup} className={cn(popupSurface, "min-w-(--anchor-width)")}>
        <BaseSelect.List className="max-h-(--available-height) overflow-y-auto rounded-[inherit] p-1.5">
          {children}
        </BaseSelect.List>
      </BaseSelect.Popup>
    </BaseSelect.Positioner>
  </BaseSelect.Portal>
);

interface ItemProps<Value extends string> {
  readonly value: Value;
  readonly children: ReactNode;
}

const Item = <Value extends string>({ value, children }: ItemProps<Value>) => (
  <BaseSelect.Item
    value={value}
    className="flex min-h-8 items-center rounded-md px-2 text-subtle outline-none data-[highlighted]:bg-neutral data-[selected]:text-default"
  >
    <BaseSelect.ItemText className="flex items-center">{children}</BaseSelect.ItemText>
    <BaseSelect.ItemIndicator keepMounted className={listIndicator}>
      <Icon icon={Tick02Icon} />
    </BaseSelect.ItemIndicator>
  </BaseSelect.Item>
);

const Separator = () => <BaseSelect.Separator className="-mx-1.5 my-1.5 border-t border-default" />;

export const Select = { Root, Trigger, Popup, Item, Separator };
