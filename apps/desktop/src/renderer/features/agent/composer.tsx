import { ArrowUp02Icon, Cancel01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChatPrompt, imageReferenceKeyOf } from "@starlight/client";
import { type EditorHandle, insertQuote, MarkdownEditor } from "@starlight/markdown/editor";
import { useStore } from "@starlight/store";
import { cn, IconButton, ScrollArea } from "@starlight/ui";
import {
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  useTransition,
} from "react";
import { useFollowLink } from "#renderer/features/references/use-follow-link.ts";
import { useMentions } from "#renderer/features/references/use-mentions.tsx";
import { borderedDropTargetStyle } from "#renderer/lib/drop-target.ts";
import { useFileDrop } from "#renderer/lib/file-drop.tsx";
import { changeDraftLater, type ChatDraft, returnToDraft } from "./chat-drafts.ts";
import { ComposerImages } from "./composer-images.tsx";
import { DELIVERY_LABELS, enterDelivery } from "./delivery.ts";
import { DraftImageViewer } from "./draft-image-viewer.tsx";
import { deleteDraftImages, readDraftImages, saveDraftImages, useDraftImages } from "./draft-images.ts";
import { referencesTo, toSentText, withoutReferencesTo } from "./image-references.ts";
import { STOP_GLYPH } from "./stop-glyph.tsx";
import { useImageReferences } from "./use-image-references.tsx";

const ESCAPE = ["Escape"];

const messageOf = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));

const projectBase = (id: string | null) => (id === null ? null : ({ _tag: "Project", id } as const));

export interface ComposerHandle {
  readonly focus: () => void;
  readonly quote: (markdown: string) => void;
}

interface Props {
  readonly projectId: string | null;
  readonly workingProjectId?: string | null;
  readonly draft: ChatDraft;
  readonly placeholder: string;
  readonly onStop?: (() => void) | undefined;
  readonly autoFocus?: boolean;
  readonly prefersSteer?: boolean;
  readonly keepsDraft?: boolean;
  readonly actions?: ReactNode;
  readonly onCancel?: (() => void) | undefined;
  readonly onSubmit: (prompt: ChatPrompt, steer: boolean) => Promise<unknown>;
  readonly ref?: Ref<ComposerHandle> | undefined;
}

export const Composer = ({
  projectId,
  workingProjectId = projectId,
  draft,
  placeholder,
  onStop,
  autoFocus = false,
  prefersSteer = false,
  keepsDraft = false,
  actions,
  onCancel,
  onSubmit,
  ref,
}: Props) => {
  const text = useStore(draft.text);
  const images = useDraftImages(draft);
  const savedDelivery = useStore(enterDelivery);
  const delivery = prefersSteer ? "steer" : savedDelivery;
  const [generation, setGeneration] = useState(0);
  const [focusRequests, setFocusRequests] = useState(0);
  const [pending, setPending] = useState(false);
  const [adding, startAdding] = useTransition();
  const [viewedId, setViewedId] = useState<string | null>(null);
  const lastAdded = useRef<Promise<unknown>>(Promise.resolve());
  const form = useRef<HTMLFormElement>(null);
  const editor = useRef<EditorHandle>(null);
  const [error, setError] = useState<string | null>(null);
  const references = useImageReferences(images);
  const mentions = useMentions(
    { projectId, relativeTo: projectBase(projectId) },
    { linkedProjectId: workingProjectId, pinned: references.choices, grouped: true },
  );
  const followLink = useFollowLink(projectBase(workingProjectId));
  const imageIds = images?.map(({ id }) => id) ?? [];
  const sentText = toSentText(text, imageIds);
  const blank = sentText === "" && imageIds.length === 0;
  const ready = images !== null && !blank && !pending && !adding;

  const requestFocus = () => setFocusRequests((count) => count + 1);
  useEffect(() => {
    if (focusRequests > 0) editor.current?.focusEnd();
  }, [focusRequests]);

  useImperativeHandle(
    ref,
    () => ({
      focus: requestFocus,
      quote: (markdown) => {
        if (editor.current) insertQuote(editor.current, markdown);
      },
    }),
    [],
  );

  const takeDraft = () => {
    const changeLater = changeDraftLater(draft);
    draft.text.set("");
    draft.images.set([]);
    setGeneration((count) => count + 1);
    return {
      discard: () => deleteDraftImages(imageIds),
      restore: () => changeLater(imageIds, () => returnToDraft(draft, text, imageIds)),
    };
  };

  const submit = (withCommand = false) => {
    if (!ready) return;
    setPending(true);
    setError(null);
    const taken = keepsDraft ? null : takeDraft();
    readDraftImages(images)
      .then((contents) =>
        onSubmit({ text: sentText, images: contents }, (delivery === "steer") !== withCommand),
      )
      .then(() => taken?.discard())
      .catch((cause: unknown) => {
        taken?.restore();
        requestFocus();
        setError(messageOf(cause));
      })
      .finally(() => setPending(false));
  };

  const addImages = (files: ReadonlyArray<File>) => {
    const changeLater = changeDraftLater(draft);
    setError(null);
    const added = lastAdded.current
      .then(() => saveDraftImages(draft, files))
      .then((ids) => {
        changeLater(ids, () => draft.images.set([...draft.images.get(), ...ids]));
        return referencesTo(ids, draft.images.get());
      })
      .catch((cause: unknown) => {
        setError(messageOf(cause));
        return "";
      });
    lastAdded.current = added;
    startAdding(async () => void (await added));
    editor.current?.insertLater(added);
  };

  useFileDrop(form, addImages);

  const follow = (url: string) => {
    const imageId = imageReferenceKeyOf(url);
    if (imageId === undefined) followLink(url);
    else setViewedId(imageId);
  };

  const removeImage = (removed: string) => {
    setError(null);
    draft.images.set(draft.images.get().filter((id) => id !== removed));
    draft.text.set(withoutReferencesTo(draft.text.get(), removed));
    deleteDraftImages([removed]);
  };

  return (
    <div className="flex flex-col gap-2">
      <form
        ref={form}
        inert={keepsDraft && pending}
        className={cn(
          "relative flex flex-col gap-2 rounded-xl border border-default bg-surface-raised p-4 shadow-xs",
          borderedDropTargetStyle,
        )}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {images?.length ? (
          <ComposerImages images={images} onOpen={setViewedId} onRemove={removeImage} />
        ) : null}
        <ScrollArea className="-my-0.5 max-h-[min(16rem,35dvh)]" contentClassName="px-1 py-0.5">
          <MarkdownEditor
            key={generation}
            ref={editor}
            value={text}
            label="Message"
            variant="message"
            className="min-h-12 chat-text"
            placeholder={placeholder}
            autoFocus={autoFocus || generation > 0}
            extensions={[mentions.extension, references.extension]}
            onChange={(read) => draft.text.set(read())}
            onPasteFiles={addImages}
            onSubmit={submit}
            onCancel={onCancel ?? onStop}
            onFollowLink={follow}
          />
        </ScrollArea>
        {mentions.element}
        {references.element}
        <div className="flex items-center justify-end gap-1">
          {actions}
          {onCancel ? (
            <IconButton
              type="button"
              icon={Cancel01Icon}
              label="Cancel"
              shortcut={ESCAPE}
              onClick={onCancel}
            />
          ) : null}
          {onStop ? (
            <IconButton
              type="button"
              icon={STOP_GLYPH}
              label="Stop"
              shortcut={ESCAPE}
              className="bg-danger text-danger highlighted:bg-danger-hovered not-aria-pressed:highlighted:text-danger"
              onClick={onStop}
            />
          ) : null}
          {onStop && blank ? null : (
            <IconButton
              type="submit"
              icon={ArrowUp02Icon}
              label={onStop ? DELIVERY_LABELS[delivery] : "Send"}
              disabled={!ready}
            />
          )}
        </div>
      </form>
      {images && viewedId !== null ? (
        <DraftImageViewer
          images={images}
          imageId={viewedId}
          onShow={setViewedId}
          onClose={() => setViewedId(null)}
        />
      ) : null}
      {error ? (
        <p role="alert" className="px-chat-gutter text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
};
