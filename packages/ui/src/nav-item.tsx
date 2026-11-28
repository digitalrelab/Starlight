import { mergeProps, useRender } from "@base-ui/react";
import { cn } from "cn";
import { type Glyph, renderGlyph } from "./icon.tsx";
import { ContextMenu } from "./menu.tsx";
import { type NavMenu, NavMenuButton } from "./nav-menu.tsx";

export interface NavItemProps extends useRender.ComponentProps<"button"> {
  readonly icon?: Glyph | undefined;
  readonly menu?: NavMenu | undefined;
  readonly selected?: boolean | undefined;
  readonly tone?: "neutral" | "warning";
}

const tones = {
  neutral: {
    item: "highlighted:bg-neutral-subtle-hovered group-engaged/nav:bg-neutral-subtle-hovered",
    icon: "text-subtle group-highlighted:text-inherit",
  },
  warning: {
    item: "bg-warning highlighted:bg-warning-hovered group-engaged/nav:bg-warning-hovered",
    icon: "text-warning",
  },
} as const;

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
  tone = "neutral",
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
          selected ? SELECTED : tones[tone].item,
          selected === false ? CURRENT_UNSELECTED : CURRENT,
          className,
        ),
        children: (
          <>
            {icon ? (
              <span className={cn("flex group-aria-[current=page]:text-inherit", tones[tone].icon)}>
                {renderGlyph(icon)}
              </span>
            ) : null}
            <span className="min-w-0 truncate text-left">{children}</span>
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
        <ContextMenu.Trigger render={<NavItemControl className={cn("pr-8", className)} {...props} />} />
        <NavMenuButton menu={menu} className="absolute inset-y-0 right-1" />
      </div>
      <ContextMenu.Popup>{menu.items}</ContextMenu.Popup>
    </ContextMenu.Root>
  ) : (
    <NavItemControl className={className} {...props} />
  );
