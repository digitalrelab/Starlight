import { StopIcon } from "@hugeicons-pro/core-solid-rounded";
import { ArrowUp02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatPrompt } from "@starlight/client";
import { MarkdownEditor } from "@starlight/markdown/editor";
import { useStore } from "@starlight/store";
import { Icon, IconButton, ScrollArea } from "@starlight/ui";
import { type ReactNode, useState, useTransition } from "react";
import { useFollowLink } from "#renderer/features/references/use-follow-link.ts";
import { useMentions } from "#renderer/features/references/use-mentions.tsx";
import type { ChatDraft } from "./chat-drafts.ts";
import { ComposerImages } from "./composer-images.tsx";
import { addDraftImages, deleteDraftImages, readDraftImages, useDraftImages } from "./draft-images.ts";

const STOP_ICON_SIZE = 12;
const STOP_SHORTCUT = ["Escape"];

const messageOf = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));

const projectBase = (id: string | null) => (id === null ? null : ({ _tag: "Project", id } as const));

interface Props {
  readonly projectId: string | null;
  readonly workingProjectId?: string | null;
  readonly draft: ChatDraft;
  readonly placeholder: string;
  readonly onStop?: (() => void) | undefined;
  readonly autoFocus?: boolean;
  readonly actions?: ReactNode;
  readonly onSubmit: (prompt: ChatPrompt) => Promise<unknown>;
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
}: Props) => {
  const text = useStore(draft.text);
  const images = useDraftImages(draft);
  const [generation, setGeneration] = useState(0);
  const [pending, setPending] = useState(false);
  const [adding, startAdding] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const mentions = useMentions({ projectId, relativeTo: projectBase(projectId) }, workingProjectId);
  const followLink = useFollowLink(projectBase(workingProjectId));
  const empty = text.trim() === "" && images?.length === 0;
  const ready = images !== null && !empty && !onStop && !pending && !adding;

  const replace = (next: string) => {
    draft.text.set(next);
    setGeneration((count) => count + 1);
  };

  const submit = () => {
    if (!ready) return;
    const ids = images.map(({ id }) => id);
    setPending(true);
    setError(null);
    replace("");
    draft.images.set([]);
    readDraftImages(images)
      .then((contents) => onSubmit({ text: text.trim(), images: contents }))
      .then(() => deleteDraftImages(ids))
      .catch((cause: unknown) => {
        replace([text, draft.text.get()].filter((part) => part !== "").join("\n\n"));
        draft.images.set([...ids, ...draft.images.get()]);
        setError(messageOf(cause));
      })
      .finally(() => setPending(false));
  };

  const addImages = (files: ReadonlyArray<File>) => {
    setError(null);
    startAdding(() => addDraftImages(draft, files).catch((cause: unknown) => setError(messageOf(cause))));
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
        {images && images.length > 0 ? <ComposerImages images={images} onRemove={removeImage} /> : null}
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
          ) : (
            <IconButton type="submit" icon={ArrowUp02Icon} label="Send" disabled={!ready} />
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
