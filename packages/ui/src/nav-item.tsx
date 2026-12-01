import { mergeProps, useRender } from "@base-ui/react";
import { cn } from "cn";
import type { ReactNode } from "react";
import { type Glyph, renderGlyph } from "./icon.tsx";
import { ContextMenu } from "./menu.tsx";
import { type NavMenu, NavMenuButton } from "./nav-menu.tsx";
import { rowStyle } from "./row.ts";

const TONES = {
  neutral: "highlighted:bg-neutral-subtle-hovered group-engaged/nav:bg-neutral-subtle-hovered",
  warning: "bg-warning highlighted:bg-warning-hovered group-engaged/nav:bg-warning-hovered",
  danger: "bg-danger highlighted:bg-danger-hovered group-engaged/nav:bg-danger-hovered",
} as const;

export interface NavItemProps extends useRender.ComponentProps<"button"> {
  readonly icon?: Glyph | undefined;
  readonly menu?: NavMenu | undefined;
  readonly selected?: boolean | undefined;
  readonly tone?: keyof typeof TONES | undefined;
  readonly trailing?: ReactNode;
  readonly detail?: ReactNode;
}

const SELECTED = "bg-selected highlighted:bg-selected-hovered group-engaged/nav:bg-selected-hovered";

const CURRENT = cn(
  "aria-[current=page]:bg-selected aria-[current=page]:text-selected",
  "aria-[current=page]:highlighted:bg-selected-hovered aria-[current=page]:group-engaged/nav:bg-selected-hovered",
);

const CURRENT_UNSELECTED = cn(
  "aria-[current=page]:bg-neutral",
  "aria-[current=page]:highlighted:bg-neutral-hovered aria-[current=page]:group-engaged/nav:bg-neutral-hovered",
);

const TRAILING_BESIDE_ACTION =
  "group-has-focus-visible/nav:min-w-12 group-hover/nav:min-w-12 group-engaged/nav:min-w-12";

const PADDING_BESIDE_ACTION =
  "group-has-focus-visible/nav:pr-14 group-hover/nav:pr-14 group-engaged/nav:pr-14";

interface ControlProps extends Omit<NavItemProps, "menu"> {
  readonly besideAction?: boolean;
}

const NavItemControl = ({
  icon,
  besideAction,
  tone = "neutral",
  trailing,
  detail,
  selected,
  render,
  className,
  children,
  "aria-description": description,
  ...props
}: ControlProps) =>
  useRender({
    render,
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        "aria-description": selected ? "Selected" : description,
        className: cn(
          rowStyle(Boolean(detail)),
          "group w-full text-default focus-ring disabled:opacity-50",
          selected ? SELECTED : TONES[tone],
          selected === false ? CURRENT_UNSELECTED : CURRENT,
          className,
        ),
        children: (
          <>
            {icon ? (
              <span
                className={cn(
                  "flex text-subtle group-highlighted:text-inherit group-aria-[current=page]:text-inherit",
                  detail && "h-9 pt-0.5",
                )}
              >
                {renderGlyph(icon)}
              </span>
            ) : null}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-left">{children}</span>
                {trailing ? (
                  <span
                    className={cn(
                      "min-w-6 shrink-0 text-right text-xs text-subtlest tabular-nums group-has-focus-visible/nav:opacity-0 group-hover/nav:opacity-0 group-engaged/nav:opacity-0",
                      besideAction && TRAILING_BESIDE_ACTION,
                    )}
                  >
                    {trailing}
                  </span>
                ) : null}
              </span>
              {detail ? <span className="flex items-center gap-1 text-xs text-subtle">{detail}</span> : null}
            </span>
          </>
        ),
      },
      props,
    ),
  });

export const NavItem = ({ menu, className, ...props }: NavItemProps) =>
  menu ? (
    <ContextMenu.Root>
      <div className="group/nav relative">
        <ContextMenu.Trigger
          render={
            <NavItemControl
              besideAction={Boolean(menu.action)}
              className={cn(!props.trailing && ["pr-8", menu.action && PADDING_BESIDE_ACTION], className)}
              {...props}
            />
          }
        />
        <NavMenuButton menu={menu} className="absolute top-0 right-1 h-8" />
      </div>
      <ContextMenu.Popup>{menu.items}</ContextMenu.Popup>
    </ContextMenu.Root>
  ) : (
    <NavItemControl className={className} {...props} />
  );
