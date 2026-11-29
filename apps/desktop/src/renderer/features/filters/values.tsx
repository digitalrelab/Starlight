import { ArrowHorizontalIcon, Calendar03Icon } from "@hugeicons-pro/core-stroke-rounded";
import { ItemHint, Menu, Swatch } from "@starlight/ui";
import type { ReactElement, ReactNode } from "react";
import type { Choice, CustomRange, Facet } from "./facets.tsx";
import { RangeEditor } from "./range-editor.tsx";

export const iconOf = ({ colorOf }: Facet, { value, icon }: Choice) => {
  const color = colorOf?.(value);
  return color === undefined ? icon : <Swatch color={color} className="mx-px size-3.5" />;
};

export const ChoiceLabel = ({ label, detail }: Choice) => (
  <>
    <span className="truncate">{label}</span>
    {detail ? <ItemHint>{detail}</ItemHint> : null}
  </>
);

const CUSTOM_ENTRIES = {
  days: { label: "Custom range", icon: Calendar03Icon },
  amounts: { label: "Between", icon: ArrowHorizontalIcon },
} satisfies Record<CustomRange["kind"], object>;

interface CustomRangeItemProps {
  readonly facet: Facet;
  readonly current?: string | undefined;
  readonly onApply: (value: string) => void;
}

export const CustomRangeItem = ({ facet: { custom }, current = "", onApply }: CustomRangeItemProps) => {
  if (!custom) return null;
  const { label, icon } = CUSTOM_ENTRIES[custom.kind];
  return (
    <>
      <Menu.Separator />
      <Menu.Panel trigger={<Menu.SubmenuTrigger icon={icon}>{label}</Menu.SubmenuTrigger>}>
        <RangeEditor custom={custom} current={current} onApply={onApply} />
      </Menu.Panel>
    </>
  );
};

interface ValueMenuProps {
  readonly facet: Facet;
  readonly trigger: ReactElement;
  readonly submenu?: boolean;
  readonly onClosed?: (() => void) | undefined;
  readonly children: (term: string) => ReactNode;
}

export const ValueMenu = ({ facet, trigger, submenu = false, onClosed, children }: ValueMenuProps) => {
  const Root = submenu ? Menu.Submenu : Menu.Root;
  const isSearchable = facet.lookup !== undefined || facet.suggest !== undefined;
  return (
    <Root
      onOpenChangeComplete={(open) => {
        if (!open) onClosed?.();
      }}
      search={
        isSearchable
          ? { placeholder: `Find ${facet.label.toLowerCase()}…`, empty: `No ${facet.noun}` }
          : undefined
      }
    >
      {trigger}
      <Menu.Popup className={isSearchable ? "max-h-[min(360px,var(--available-height))] w-70" : undefined}>
        {children}
      </Menu.Popup>
    </Root>
  );
};
