import { cn, EASING, GLIDE_MS, isStill } from "@starlight/ui";
import { type ComponentProps, useLayoutEffect, useRef } from "react";

interface Props extends ComponentProps<"div"> {
  readonly trigger: unknown;
  readonly anchor?: "top" | "bottom";
}

export const SmoothHeight = ({ trigger, anchor = "bottom", className, ...props }: Props) => {
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef(trigger);
  const height = useRef<number | null>(null);
  const animation = useRef<Animation>(null);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element || trigger === shown.current) return;
    shown.current = trigger;
    animation.current?.cancel();
    const from = height.current;
    const to = element.getBoundingClientRect().height;
    if (from === null || from === to || isStill()) return;
    animation.current = element.animate(
      { height: [`${from}px`, `${to}px`], overflow: ["clip", "clip"] },
      { duration: GLIDE_MS, easing: EASING },
    );
  }, [trigger]);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      height.current = element.getBoundingClientRect().height;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={box}
      className={cn("flex min-h-0 flex-col", anchor === "top" ? "justify-start" : "justify-end", className)}
      {...props}
    />
  );
};
