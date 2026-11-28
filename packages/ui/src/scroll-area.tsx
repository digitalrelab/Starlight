import { ScrollArea as BaseScrollArea } from "@base-ui/react";
import type { ComponentProps, Ref } from "react";
import { cn } from "cn";

const AXES = {
  vertical: {
    fade: "scroll-fade-y",
    content: { minWidth: 0 },
    scrollbar: "w-1 justify-center",
    thumb: "w-full",
  },
  horizontal: {
    fade: "scroll-fade-x",
    content: undefined,
    scrollbar: "h-1 flex-col justify-center",
    thumb: "h-full",
  },
};

export interface ScrollAreaProps extends Omit<ComponentProps<typeof BaseScrollArea.Viewport>, "className"> {
  readonly orientation?: keyof typeof AXES;
  readonly className?: string;
  readonly viewportClassName?: string;
  readonly contentClassName?: string;
  readonly contentRef?: Ref<HTMLDivElement>;
}

export const ScrollArea = ({
  orientation = "vertical",
  className,
  viewportClassName,
  contentClassName,
  contentRef,
  children,
  ...props
}: ScrollAreaProps) => {
  const axis = AXES[orientation];
  return (
    <BaseScrollArea.Root className={cn("relative flex min-h-0 flex-col", className)}>
      <BaseScrollArea.Viewport
        className={cn("min-h-0 flex-1 overscroll-contain outline-none", axis.fade, viewportClassName)}
        {...props}
      >
        <BaseScrollArea.Content ref={contentRef} className={contentClassName} style={axis.content}>
          {children}
        </BaseScrollArea.Content>
      </BaseScrollArea.Viewport>
      <BaseScrollArea.Scrollbar
        orientation={orientation}
        className={cn(
          "m-1 flex opacity-0 transition-opacity data-[hovering]:opacity-100 data-[scrolling]:opacity-100",
          axis.scrollbar,
        )}
      >
        <BaseScrollArea.Thumb className={cn("rounded-full bg-neutral-subtle-hovered", axis.thumb)} />
      </BaseScrollArea.Scrollbar>
    </BaseScrollArea.Root>
  );
};
