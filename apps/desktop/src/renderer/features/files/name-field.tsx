import type { CreatableKind, Entry, EntryRef } from "@starlight/client";
import { cn, type FinalFocus, InlineNameField } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";
import { NAME_TEXT, splitName } from "./entry-name.tsx";

export type NameDraft = { readonly name: string; readonly problem: string | null } & (
  | { readonly target: null; readonly kind: CreatableKind }
  | ({ readonly target: EntryRef } & Pick<Entry, "sourceKey" | "kind">)
);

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
  readonly finalFocus?: FinalFocus | undefined;
}

export const NameField = ({ projectId, directory, draft, className, onNamed, ...field }: Props) => {
  const { mutations } = useStarlight();
  const save = useMutation(mutations.nameEntry());
  const failure = save.isError
    ? { name: save.variables.name, message: save.error.message }
    : draft.problem === null
      ? null
      : { name: draft.name, message: draft.problem };

  return (
    <InlineNameField
      {...field}
      label="Name"
      name={draft.name}
      isNew={draft.target === null}
      saving={save.isPending}
      failure={failure}
      failureTitle="Couldn’t rename the item"
      select={(input) =>
        input.setSelectionRange(0, splitName({ name: input.value, kind: draft.kind }).stem.length)
      }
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
