import { Tooltip as BaseTooltip } from "@base-ui/react";
import { type ComponentProps, useEffect, useEffectEvent, useRef, useState } from "react";
import { hasCutOffText } from "./cut-off-text.ts";
import { TooltipPopup } from "./tooltip.tsx";
import { type PausedItem, trackPauses } from "./track-pauses.ts";

interface Props
  extends Omit<ComponentProps<"div">, "ref">, Pick<ComponentProps<typeof TooltipPopup>, "side"> {
  readonly onlyWhenCutOff?: boolean;
}

export const ListTooltip = ({ onlyWhenCutOff = false, side, ...props }: Props) => {
  const list = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<PausedItem | null>(null);
  const open = shown !== null;

  const change = useEffectEvent((paused: PausedItem | null) =>
    setShown(paused && onlyWhenCutOff && !hasCutOffText(paused.element) ? null : paused),
  );
  useEffect(() => (list.current ? trackPauses(list.current, (paused) => change(paused)) : undefined), []);

  return (
    <>
      <div ref={list} {...props} />
      <BaseTooltip.Root
        open={open}
        disableHoverablePopup
        onOpenChange={(_, details) => {
          details.cancel();
          details.allowPropagation();
        }}
      >
        <TooltipPopup open={open} anchor={shown?.element} side={side}>
          {shown?.label}
        </TooltipPopup>
      </BaseTooltip.Root>
    </>
  );
};
