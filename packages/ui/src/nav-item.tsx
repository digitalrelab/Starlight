import { mergeProps, useRender } from "@base-ui/react";
import { cn } from "cn";
import type { ReactNode } from "react";
import { type Glyph, renderGlyph } from "./glyph.tsx";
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
  readonly trailingLabel?: ReactNode;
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

const NavItemControl = ({
  icon,
  tone = "neutral",
  trailing,
  trailingLabel,
  detail,
  selected,
  render,
  className,
  children,
  "aria-description": description,
  ...props
}: Omit<NavItemProps, "menu">) =>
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
                <span className="min-w-0 flex-1 truncate text-left nav-active:mask-r-from-[calc(100%-1.5rem)] nav-active:text-clip">
                  {children}
                </span>
                {trailing ? (
                  <span
                    className={cn(
                      "flex shrink-0 items-center",
                      trailingLabel
                        ? "transition-[padding] duration-150 nav-active:pr-6 motion-reduce:transition-none"
                        : "nav-active:opacity-0",
                    )}
                  >
                    {trailing}
                    {trailingLabel ? (
                      <span
                        aria-hidden
                        className="max-w-0 overflow-hidden text-xs font-medium whitespace-nowrap opacity-0 transition-[max-width,opacity] duration-150 nav-active:max-w-28 nav-active:opacity-100 motion-reduce:transition-none"
                      >
                        <span className="pl-1">{trailingLabel}</span>
                      </span>
                    ) : null}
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
            <NavItemControl className={cn(!props.trailing && "nav-active:pr-8", className)} {...props} />
          }
        />
        <NavMenuButton menu={menu} className="absolute top-0 right-1 h-8" />
      </div>
      <ContextMenu.Popup>{menu.items}</ContextMenu.Popup>
    </ContextMenu.Root>
  ) : (
    <NavItemControl className={className} {...props} />
  );
