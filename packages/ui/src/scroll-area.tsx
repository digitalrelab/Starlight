import { ScrollArea as BaseScrollArea } from "@base-ui/react";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { cn } from "cn";

const AXES = {
  vertical: { overscroll: "overscroll-y-contain", scrollbar: "w-1", thumb: "w-full" },
  horizontal: { overscroll: "overscroll-x-contain", scrollbar: "h-1 flex-col", thumb: "h-full" },
};

type Axis = keyof typeof AXES;

const ORIENTATIONS = {
  vertical: { fade: "scroll-fade-y", minWidth: 0, axes: ["vertical"] },
  horizontal: { fade: "scroll-fade-x", minWidth: "fit-content", axes: ["horizontal"] },
  both: { fade: "scroll-fade-y", minWidth: "fit-content", axes: ["vertical", "horizontal"] },
} satisfies Record<string, { fade: string; minWidth: CSSProperties["minWidth"]; axes: ReadonlyArray<Axis> }>;

export interface ScrollAreaProps extends Omit<ComponentProps<typeof BaseScrollArea.Viewport>, "className"> {
  readonly orientation?: keyof typeof ORIENTATIONS;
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
  const { fade: fadeClass, minWidth, axes } = ORIENTATIONS[orientation];
  const Content = observeContent ? BaseScrollArea.Content : "div";
  return (
    <BaseScrollArea.Root className={cn("relative flex min-h-0 flex-col", className)}>
      <BaseScrollArea.Viewport
        className={cn(
          "min-h-0 flex-1 outline-none",
          axes.map((scrolled) => AXES[scrolled].overscroll),
          fade && fadeClass,
          viewportClassName,
        )}
        style={
          fadeInset === undefined ? undefined : ({ "--scroll-fade-inset": `${fadeInset}px` } as CSSProperties)
        }
        {...props}
      >
        <Content className={contentClassName} style={{ minWidth }}>
          {children}
        </Content>
      </BaseScrollArea.Viewport>
      {footer}
      {axes.map((scrolled) => (
        <BaseScrollArea.Scrollbar
          key={scrolled}
          orientation={scrolled}
          className={cn(
            "m-1 flex justify-center opacity-0 transition-opacity data-[hovering]:opacity-100 data-[scrolling]:opacity-100",
            AXES[scrolled].scrollbar,
          )}
        >
          <BaseScrollArea.Thumb
            className={cn("rounded-full bg-neutral-subtle-hovered", AXES[scrolled].thumb)}
          />
        </BaseScrollArea.Scrollbar>
      ))}
    </BaseScrollArea.Root>
  );
};
