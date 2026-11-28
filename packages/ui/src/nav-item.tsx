import { mergeProps, useRender } from "@base-ui/react";
import { cn } from "cn";
import type { ReactNode } from "react";
import { type Glyph, renderGlyph } from "./icon.tsx";
import { ContextMenu } from "./menu.tsx";
import { type NavMenu, NavMenuButton } from "./nav-menu.tsx";

export interface NavItemProps extends useRender.ComponentProps<"button"> {
  readonly icon?: Glyph | undefined;
  readonly menu?: NavMenu | undefined;
  readonly selected?: boolean | undefined;
  readonly detail?: string | undefined;
  readonly trailing?: ReactNode;
}

const UNSELECTED = "highlighted:bg-neutral-subtle-hovered group-engaged/nav:bg-neutral-subtle-hovered";

const SELECTED = "bg-selected highlighted:bg-selected-hovered group-engaged/nav:bg-selected-hovered";

const CURRENT = cn(
  "aria-[current=page]:bg-selected aria-[current=page]:text-selected",
  "aria-[current=page]:highlighted:bg-selected-hovered aria-[current=page]:group-engaged/nav:bg-selected-hovered",
);

const CURRENT_UNSELECTED = cn(
  "aria-[current=page]:bg-neutral",
  "aria-[current=page]:highlighted:bg-neutral-hovered aria-[current=page]:group-engaged/nav:bg-neutral-hovered",
);

const NavItemControl = ({
  icon,
  detail,
  trailing,
  selected,
  render,
  className,
  children,
  ...props
}: Omit<NavItemProps, "menu">) =>
  useRender({
    render,
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        "aria-description": selected ? "Selected" : undefined,
        className: cn(
          "group flex h-8 w-full items-center gap-2 rounded-md px-2 text-base text-default focus-ring disabled:opacity-50",
          selected ? SELECTED : UNSELECTED,
          selected === false ? CURRENT_UNSELECTED : CURRENT,
          className,
        ),
        children: (
          <>
            {icon ? (
              <span className="flex text-subtle group-highlighted:text-inherit group-aria-[current=page]:text-inherit">
                {renderGlyph(icon)}
              </span>
            ) : null}
            <span className="min-w-0 truncate text-left">{children}</span>
            {detail ? (
              <span className="ml-auto max-w-1/3 shrink-0 truncate text-xs text-subtlest">{detail}</span>
            ) : null}
            {detail || trailing ? (
              <span
                className={cn(
                  !detail && "ml-auto",
                  "min-w-6 shrink-0 text-right text-xs text-subtlest tabular-nums group-has-focus-visible/nav:opacity-0 group-hover/nav:opacity-0 group-engaged/nav:opacity-0",
                )}
              >
                {trailing}
              </span>
            ) : null}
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
              className={cn(!props.detail && !props.trailing && "pr-8", className)}
              {...props}
            />
          }
        />
        <NavMenuButton menu={menu} className="absolute inset-y-0 right-1" />
      </div>
      <ContextMenu.Popup>{menu.items}</ContextMenu.Popup>
    </ContextMenu.Root>
  ) : (
    <NavItemControl className={className} {...props} />
  );
