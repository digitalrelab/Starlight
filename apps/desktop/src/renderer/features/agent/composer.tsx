import { StopIcon } from "@hugeicons-pro/core-solid-rounded";
import { ArrowUp02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatPrompt } from "@starlight/client";
import { MarkdownEditor } from "@starlight/markdown/editor";
import { useStore } from "@starlight/store";
import { Icon, IconButton, ScrollArea } from "@starlight/ui";
import { type ReactNode, type Ref, useImperativeHandle, useState, useTransition } from "react";
import { useFollowLink } from "#renderer/features/references/use-follow-link.ts";
import { useMentions } from "#renderer/features/references/use-mentions.tsx";
import { changeDraftLater, type ChatDraft, returnToDraft } from "./chat-drafts.ts";
import { ComposerImages } from "./composer-images.tsx";
import { deleteDraftImages, readDraftImages, saveDraftImages, useDraftImages } from "./draft-images.ts";

const STOP_ICON_SIZE = 12;
const STOP_SHORTCUT = ["Escape"];

const messageOf = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));

const projectBase = (id: string | null) => (id === null ? null : ({ _tag: "Project", id } as const));

export interface ComposerHandle {
  readonly focus: () => void;
}

interface Props {
  readonly projectId: string | null;
  readonly workingProjectId?: string | null;
  readonly draft: ChatDraft;
  readonly placeholder: string;
  readonly onStop?: (() => void) | undefined;
  readonly autoFocus?: boolean;
  readonly actions?: ReactNode;
  readonly onSubmit: (prompt: ChatPrompt) => Promise<unknown>;
  readonly ref?: Ref<ComposerHandle> | undefined;
}

export const Composer = ({
  projectId,
  workingProjectId = projectId,
  draft,
  placeholder,
  onStop,
  autoFocus = false,
  actions,
  onSubmit,
  ref,
}: Props) => {
  const text = useStore(draft.text);
  const images = useDraftImages(draft);
  const [generation, setGeneration] = useState(0);
  const [pending, setPending] = useState(false);
  const [adding, startAdding] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const mentions = useMentions({ projectId, relativeTo: projectBase(projectId) }, workingProjectId);
  const followLink = useFollowLink(projectBase(workingProjectId));
  const blank = text.trim() === "" && !images?.length;
  const ready = images !== null && !blank && !pending && !adding;

  const recreateEditor = () => setGeneration((count) => count + 1);
  useImperativeHandle(ref, () => ({ focus: recreateEditor }), []);

  const submit = () => {
    if (!ready) return;
    const ids = images.map(({ id }) => id);
    const changeLater = changeDraftLater(draft);
    setPending(true);
    setError(null);
    draft.text.set("");
    draft.images.set([]);
    recreateEditor();
    readDraftImages(images)
      .then((contents) => onSubmit({ text: text.trim(), images: contents }))
      .then(() => deleteDraftImages(ids))
      .catch((cause: unknown) => {
        changeLater(ids, () => returnToDraft(draft, text, ids));
        recreateEditor();
        setError(messageOf(cause));
      })
      .finally(() => setPending(false));
  };

  const addImages = (files: ReadonlyArray<File>) => {
    const changeLater = changeDraftLater(draft);
    setError(null);
    startAdding(() =>
      saveDraftImages(draft, files)
        .then((ids) => changeLater(ids, () => draft.images.set([...draft.images.get(), ...ids])))
        .catch((cause: unknown) => setError(messageOf(cause))),
    );
  };

  const removeImage = (removed: string) => {
    setError(null);
    draft.images.set(draft.images.get().filter((id) => id !== removed));
    deleteDraftImages([removed]);
  };

  return (
    <div className="flex flex-col gap-2">
      <form
        className="relative flex flex-col gap-2 rounded-xl border border-default bg-surface-raised p-3 shadow-xs"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {images?.length ? <ComposerImages images={images} onRemove={removeImage} /> : null}
        <ScrollArea className="-my-0.5 max-h-[min(16rem,35dvh)]" contentClassName="px-1 py-0.5">
          <MarkdownEditor
            key={generation}
            value={text}
            label="Message"
            variant="message"
            className="min-h-12 chat-text"
            placeholder={placeholder}
            autoFocus={autoFocus || generation > 0}
            extensions={mentions.extension}
            onChange={(read) => draft.text.set(read())}
            onPasteFiles={addImages}
            onSubmit={submit}
            onCancel={onStop}
            onFollowLink={followLink}
          />
        </ScrollArea>
        {mentions.element}
        <div className="flex items-center justify-end gap-1">
          {actions}
          {onStop ? (
            <IconButton
              type="button"
              icon={<Icon icon={StopIcon} size={STOP_ICON_SIZE} />}
              label="Stop"
              shortcut={STOP_SHORTCUT}
              className="bg-danger text-danger highlighted:bg-danger-hovered not-aria-pressed:highlighted:text-danger"
              onClick={onStop}
            />
          ) : null}
          {onStop && blank ? null : (
            <IconButton
              type="submit"
              icon={ArrowUp02Icon}
              label={onStop ? "Queue" : "Send"}
              disabled={!ready}
            />
          )}
        </div>
      </form>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
};
