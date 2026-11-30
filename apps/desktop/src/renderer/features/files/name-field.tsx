import type { CreatableKind, Entry, EntryRef } from "@starlight/client";
import { cn, toastFailure, Tooltip } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { type SyntheticEvent, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { NAME_TEXT, splitName } from "./entry-name.tsx";

export type NameDraft = { readonly name: string; readonly problem: string | null } & (
  | { readonly target: null; readonly kind: CreatableKind }
  | ({ readonly target: EntryRef } & Pick<Entry, "sourceKey" | "kind">)
);

export type FinalFocus = (field: HTMLInputElement) => HTMLElement | null | undefined;

export const renameDraft = ({ ref, sourceKey, kind, name }: Entry) =>
  ({ target: ref, sourceKey, kind, name, problem: null }) satisfies NameDraft;

const stopPropagation = (event: SyntheticEvent) => event.stopPropagation();

const selectStem = (input: HTMLInputElement, kind: Entry["kind"]) =>
  input.setSelectionRange(0, splitName({ name: input.value, kind }).stem.length);

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly draft: NameDraft;
  readonly className?: string;
  readonly onNamed?: (ref: EntryRef) => void;
  readonly onEnd: () => void;
  readonly isCurrent?: () => boolean;
  readonly finalFocus?: FinalFocus | undefined;
}

export const NameField = ({
  projectId,
  directory,
  draft,
  className,
  onNamed,
  onEnd,
  isCurrent = () => true,
  finalFocus,
}: Props) => {
  const { mutations } = useStarlight();
  const save = useMutation(mutations.nameEntry());
  const [name, setName] = useState(draft.name);
  const ref = useRef<HTMLInputElement>(null);
  const ended = useRef(false);
  const failure = save.isError
    ? { name: save.variables.name, message: save.error.message }
    : draft.problem === null
      ? null
      : { name: draft.name, message: draft.problem };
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
    if (trimmed === "" || (draft.target !== null && trimmed === draft.name)) return end();
    if (save.isPending || problem) return;
    const base = { projectId, directory, name: trimmed };
    const request =
      draft.target === null
        ? { ...base, kind: draft.kind }
        : { ...base, entry: draft.target, sourceKey: draft.sourceKey };
    void save.mutateAsync(request).then(
      (named) => {
        if (!isOpen()) return;
        onNamed?.(named);
        end();
      },
      (error: Error) => {
        if (!isOpen() || ref.current) return;
        end();
        toastFailure("Couldn’t rename the item", error.message);
      },
    );
  };

  return (
    <Tooltip label={problem ?? ""} open={problem !== null} side="bottom">
      <input
        ref={ref}
        autoFocus
        aria-label="Name"
        aria-invalid={problem !== null}
        value={name}
        readOnly={save.isPending}
        spellCheck={false}
        autoComplete="off"
        onFocus={(event) => selectStem(event.currentTarget, draft.kind)}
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
        className={cn("min-w-0 flex-1 bg-transparent outline-none", NAME_TEXT, className)}
      />
    </Tooltip>
  );
};
