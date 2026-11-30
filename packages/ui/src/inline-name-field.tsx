import { cn } from "cn";
import { type SyntheticEvent, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { toastFailure } from "./toast.tsx";
import { Tooltip } from "./tooltip.tsx";

export type FinalFocus = (field: HTMLInputElement) => HTMLElement | null | undefined;

interface NameFailure {
  readonly name: string;
  readonly message: string;
}

const stopPropagation = (event: SyntheticEvent) => event.stopPropagation();

const selectAll = (input: HTMLInputElement) => input.select();

interface Props<Saved> {
  readonly label: string;
  readonly name: string;
  readonly isNew?: boolean;
  readonly saving: boolean;
  readonly failure: NameFailure | null;
  readonly failureTitle: string;
  readonly className?: string | undefined;
  readonly select?: (input: HTMLInputElement) => void;
  readonly onSave: (name: string) => Promise<Saved>;
  readonly onSaved?: ((saved: Saved) => void) | undefined;
  readonly onEnd: () => void;
  readonly isCurrent?: (() => boolean) | undefined;
  readonly finalFocus?: FinalFocus | undefined;
}

export const InlineNameField = <Saved,>({
  label,
  name: initial,
  isNew = false,
  saving,
  failure,
  failureTitle,
  className,
  select = selectAll,
  onSave,
  onSaved,
  onEnd,
  isCurrent = () => true,
  finalFocus,
}: Props<Saved>) => {
  const [name, setName] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const ended = useRef(false);
  const problem = failure?.name === name.trim() ? failure.message : null;

  const returnFocus = useEffectEvent((field: HTMLInputElement) => {
    const next = document.activeElement === field ? finalFocus?.(field) : null;
    if (!next) return;
    queueMicrotask(() => {
      const isUnclaimed = !field.isConnected && document.activeElement === document.body;
      if (isUnclaimed) next.focus({ preventScroll: true });
    });
  });
  useLayoutEffect(() => {
    const field = ref.current;
    return () => {
      if (field) returnFocus(field);
    };
  }, []);

  const end = () => {
    ended.current = true;
    onEnd();
  };

  const isOpen = () => !ended.current && isCurrent();

  const commit = () => {
    const trimmed = name.trim();
    if (trimmed === "" || (!isNew && trimmed === initial)) return end();
    if (saving || problem) return;
    void onSave(trimmed).then(
      (saved) => {
        if (!isOpen()) return;
        onSaved?.(saved);
        end();
      },
      (error: Error) => {
        if (!isOpen() || ref.current) return;
        end();
        toastFailure(failureTitle, error.message);
      },
    );
  };

  return (
    <Tooltip label={problem ?? ""} open={problem !== null} side="bottom">
      <input
        ref={ref}
        autoFocus
        aria-label={label}
        aria-invalid={problem !== null}
        value={name}
        readOnly={saving}
        spellCheck={false}
        autoComplete="off"
        onFocus={(event) => select(event.currentTarget)}
        onChange={(event) => setName(event.currentTarget.value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") commit();
          if (event.key === "Escape") end();
        }}
        onBlur={() => {
          if (ended.current || !document.hasFocus()) return;
          if (problem) end();
          else commit();
        }}
        onClick={stopPropagation}
        onPointerDown={stopPropagation}
        onContextMenu={stopPropagation}
        className={cn("min-w-0 flex-1 bg-transparent outline-none", className)}
      />
    </Tooltip>
  );
};
