import { ScrollArea as BaseScrollArea } from "@base-ui/react";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { cn } from "cn";

const SCROLLBARS = {
  vertical: { scrollbar: "w-1", thumb: "w-full" },
  horizontal: { scrollbar: "h-1 flex-col", thumb: "h-full" },
};

type Axis = keyof typeof SCROLLBARS;

const AXES = {
  vertical: {
    fade: "scroll-fade-y",
    overscroll: "overscroll-y-contain",
    minWidth: 0,
    scrollbars: ["vertical"],
  },
  horizontal: {
    fade: "scroll-fade-x",
    overscroll: "overscroll-x-contain",
    minWidth: "fit-content",
    scrollbars: ["horizontal"],
  },
  both: {
    fade: "scroll-fade-y",
    overscroll: "overscroll-contain",
    minWidth: "fit-content",
    scrollbars: ["vertical", "horizontal"],
  },
} satisfies Record<
  string,
  {
    fade: string;
    overscroll: string;
    minWidth: CSSProperties["minWidth"];
    scrollbars: ReadonlyArray<Axis>;
  }
>;

export interface ScrollAreaProps extends Omit<ComponentProps<typeof BaseScrollArea.Viewport>, "className"> {
  readonly orientation?: keyof typeof AXES;
  readonly className?: string;
  readonly viewportClassName?: string;
  readonly contentClassName?: string;
  readonly observeContent?: boolean;
  readonly fade?: boolean;
  readonly fadeInset?: number;
  readonly footer?: ReactNode;
}

export const ScrollAreaContentObserver = () => (
  <div className="pointer-events-none absolute inset-0">
    <BaseScrollArea.Content className="size-full" />
  </div>
);

export const ScrollArea = ({
  orientation = "vertical",
  className,
  viewportClassName,
  contentClassName,
  observeContent = true,
  fade = true,
  fadeInset,
  footer,
  children,
  ...props
}: ScrollAreaProps) => {
  const axis = AXES[orientation];
  const Content = observeContent ? BaseScrollArea.Content : "div";
  return (
    <BaseScrollArea.Root className={cn("relative flex min-h-0 flex-col", className)}>
      <BaseScrollArea.Viewport
        className={cn("min-h-0 flex-1 outline-none", axis.overscroll, fade && axis.fade, viewportClassName)}
        style={
          fadeInset === undefined ? undefined : ({ "--scroll-fade-inset": `${fadeInset}px` } as CSSProperties)
        }
        {...props}
      >
        <Content className={contentClassName} style={{ minWidth: axis.minWidth }}>
          {children}
        </Content>
      </BaseScrollArea.Viewport>
      {footer}
      {axis.scrollbars.map((scrolled) => (
        <BaseScrollArea.Scrollbar
          key={scrolled}
          orientation={scrolled}
          className={cn(
            "m-1 flex justify-center opacity-0 transition-opacity data-[hovering]:opacity-100 data-[scrolling]:opacity-100",
            SCROLLBARS[scrolled].scrollbar,
          )}
        >
          <BaseScrollArea.Thumb
            className={cn("rounded-full bg-neutral-subtle-hovered", SCROLLBARS[scrolled].thumb)}
          />
        </BaseScrollArea.Scrollbar>
      ))}
    </BaseScrollArea.Root>
  );
};
