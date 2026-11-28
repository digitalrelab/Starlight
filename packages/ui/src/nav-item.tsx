import { Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { mergeProps, useRender } from "@base-ui/react";
import { cn } from "cn";
import { type Glyph, Icon, renderGlyph } from "./icon.tsx";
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
    item: "highlighted:bg-neutral-subtle-hovered group-engaged/nav-item:bg-neutral-subtle-hovered",
    icon: "text-subtle group-highlighted:text-inherit",
  },
  warning: {
    item: "bg-warning highlighted:bg-warning-hovered group-engaged/nav-item:bg-warning-hovered",
    icon: "text-warning",
  },
} as const;

const NavItemControl = ({
  icon,
  tone = "neutral",
  render,
  className,
  children,
  ...props
}: Omit<NavItemProps, "menu" | "selected">) =>
  useRender({
    render,
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        className: cn(
          "group flex h-8 w-full items-center gap-2 rounded-md px-2 text-base text-default focus-ring disabled:opacity-50",
          tones[tone].item,
          "aria-[current=page]:bg-selected aria-[current=page]:text-selected",
          "aria-[current=page]:highlighted:bg-selected-hovered aria-[current=page]:group-engaged/nav-item:bg-selected-hovered",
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

export const NavItem = ({ menu, selected = false, className, ...props }: NavItemProps) =>
  menu ? (
    <ContextMenu.Root>
      <div className="group/nav-item relative">
        <ContextMenu.Trigger
          render={
            <NavItemControl
              className={cn(selected ? "bg-neutral pr-14 highlighted:bg-neutral-hovered" : "pr-8", className)}
              {...props}
            />
          }
        />
        {selected ? (
          <span
            role="img"
            aria-label="Selected"
            className="pointer-events-none absolute inset-y-0 right-2 my-auto grid size-4 place-items-center rounded-full bg-selected-bold text-inverse"
          >
            <Icon icon={Tick02Icon} size={10} strokeWidth={2.5} />
          </span>
        ) : null}
        <div
          className={cn(
            "absolute inset-y-0 flex items-center opacity-0 group-focus-within/nav-item:opacity-100 group-hover/nav-item:opacity-100 group-engaged/nav-item:opacity-100",
            selected ? "right-7" : "right-1",
          )}
        >
          <NavMenuButton {...menu} />
        </div>
      </div>
      <ContextMenu.Popup>{menu.items}</ContextMenu.Popup>
    </ContextMenu.Root>
  ) : (
    <NavItemControl className={className} {...props} />
  );
