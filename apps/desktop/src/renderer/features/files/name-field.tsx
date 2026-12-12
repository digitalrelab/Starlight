import type { CreatableKind, Entry, EntryRef } from "@starlight/client";
import { cn, type FinalFocus, InlineNameField } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { NAME_TEXT, splitName } from "./entry-name.tsx";

export type NameDraft = { readonly name: string; readonly problem: string | null } & (
  | { readonly target: null; readonly kind: CreatableKind }
  | ({ readonly target: EntryRef } & Pick<Entry, "sourceKey" | "kind">)
);

export const selectStem = (kind: Entry["kind"]) => (input: HTMLInputElement) =>
  input.setSelectionRange(0, splitName({ name: input.value, kind }).stem.length);

export const renameDraft = ({ ref, sourceKey, kind, name }: Entry) =>
  ({ target: ref, sourceKey, kind, name, problem: null }) satisfies NameDraft;

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly draft: NameDraft;
  readonly className?: string;
  readonly onNamed?: (ref: EntryRef) => void;
  readonly onEnd: () => void;
  readonly isCurrent?: () => boolean;
  readonly finalFocus: FinalFocus;
}

export const NameField = ({ projectId, directory, draft, className, onNamed, ...field }: Props) => {
  const { mutations } = useStarlight();
  const save = useMutation(mutations.nameEntry());
  return (
    <InlineNameField
      {...field}
      label="Name"
      name={draft.name}
      problem={draft.problem}
      isNew={draft.target === null}
      failureTitle={draft.target === null ? "Couldn’t create the item" : "Couldn’t rename the item"}
      select={selectStem(draft.kind)}
      onSave={(name) => {
        const base = { projectId, directory, name };
        return save.mutateAsync(
          draft.target === null
            ? { ...base, kind: draft.kind }
            : { ...base, entry: draft.target, sourceKey: draft.sourceKey },
        );
      }}
      onSaved={onNamed}
      className={cn(NAME_TEXT, className)}
    />
  );
};
