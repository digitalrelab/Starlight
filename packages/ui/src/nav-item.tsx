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
  readonly mark?: ReactNode;
  readonly trailing?: ReactNode;
  readonly detail?: ReactNode;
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
  mark,
  trailing,
  detail,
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
          "group flex w-full items-center gap-2 rounded-md px-2 text-base text-default focus-ring disabled:opacity-50",
          detail ? "h-12" : "h-8",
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
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-left">{children}</span>
                {mark}
                {trailing ? (
                  <span className="min-w-6 shrink-0 text-right text-xs text-subtlest tabular-nums group-has-focus-visible/nav:opacity-0 group-hover/nav:opacity-0 group-engaged/nav:opacity-0">
                    {trailing}
                  </span>
                ) : null}
              </span>
              {detail ? (
                <span className="flex h-4 items-center gap-1 text-xs text-subtle">{detail}</span>
              ) : null}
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
          render={<NavItemControl className={cn(!props.trailing && "pr-8", className)} {...props} />}
        />
        <NavMenuButton menu={menu} className="absolute top-0 right-1 h-8" />
      </div>
      <ContextMenu.Popup>{menu.items}</ContextMenu.Popup>
    </ContextMenu.Root>
  ) : (
    <NavItemControl className={className} {...props} />
  );
