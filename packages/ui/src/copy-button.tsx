import { Copy01Icon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { cn } from "cn";
import { useEffect, useState } from "react";
import { IconButton, type IconButtonProps } from "./icon-button.tsx";
import { Icon } from "./icon.tsx";
import { toastFailure } from "./toast.tsx";
import { Tooltip } from "./tooltip.tsx";

const COPIED_MS = 2000;

const glyphStyle = (shown: boolean) =>
  cn(
    "col-start-1 row-start-1 transition-[opacity,scale] motion-reduce:transition-none",
    !shown && "scale-50 opacity-0",
  );

interface Props {
  readonly size: NonNullable<IconButtonProps["size"]>;
  readonly failure: string;
  readonly copy: () => Promise<void>;
}

export const CopyButton = ({ size, failure, copy }: Props) => {
  const [lastCopy, setLastCopy] = useState<object | null>(null);
  const [hinting, setHinting] = useState(false);
  const copied = lastCopy !== null;
  const label = copied ? "Copied" : "Copy";

  useEffect(() => {
    if (lastCopy === null) return;
    const timer = setTimeout(() => setLastCopy(null), COPIED_MS);
    return () => clearTimeout(timer);
  }, [lastCopy]);

  const press = () =>
    copy().then(
      () => {
        setLastCopy({});
        setHinting(false);
      },
      (error: Error) => toastFailure(failure, error.message),
    );

  return (
    <>
      <Tooltip label={label} open={copied || hinting} onOpenChange={setHinting} closeOnClick={false}>
        <IconButton
          size={size}
          icon={
            <span className="grid">
              <Icon icon={Copy01Icon} className={glyphStyle(!copied)} />
              <Icon icon={Tick02Icon} className={cn("text-success", glyphStyle(copied))} />
            </span>
          }
          label={label}
          tooltip={false}
          data-copied={copied ? "" : undefined}
          onClick={() => void press()}
        />
      </Tooltip>
      <span role="status" className="sr-only">
        {copied ? label : null}
      </span>
    </>
  );
};
