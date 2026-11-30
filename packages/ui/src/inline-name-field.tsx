import { cn } from "cn";
import {
  type RefObject,
  type SyntheticEvent,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { toastFailure } from "./toast.tsx";
import { Tooltip } from "./tooltip.tsx";

export type FinalFocus =
  | RefObject<HTMLElement | null>
  | ((field: HTMLInputElement) => HTMLElement | null | undefined);

const stopPropagation = (event: SyntheticEvent) => event.stopPropagation();

const selectAll = (input: HTMLInputElement) => input.select();

interface Props<Saved> {
  readonly label: string;
  readonly name: string;
  readonly problem?: string | null;
  readonly isNew?: boolean;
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
  problem: initialProblem = null,
  isNew = false,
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
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState({ name: initial, message: initialProblem });
  const ref = useRef<HTMLInputElement>(null);
  const ended = useRef(false);
  const problem = failure.name === name.trim() ? failure.message : null;

  const returnFocus = useEffectEvent((field: HTMLInputElement) => {
    if (!finalFocus || document.activeElement !== field) return;
    const target = typeof finalFocus === "function" ? { current: finalFocus(field) } : finalFocus;
    queueMicrotask(() => {
      const isUnclaimed = !field.isConnected && document.activeElement === document.body;
      if (isUnclaimed) target.current?.focus({ preventScroll: true });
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
    setSaving(true);
    void onSave(trimmed).then(
      (saved) => {
        if (!isOpen()) return;
        onSaved?.(saved);
        end();
      },
      (error: Error) => {
        if (isOpen()) {
          if (ref.current) {
            setSaving(false);
            setFailure({ name: trimmed, message: error.message });
            return;
          }
          end();
        }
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
