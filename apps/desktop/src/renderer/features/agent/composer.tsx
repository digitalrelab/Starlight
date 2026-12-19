import { type ChatPrompt, imageReferenceKeyOf, projectBase } from "@starlight/client";
import { type Placement, replaceSelected } from "@starlight/editor";
import { appendInline } from "@starlight/editor/inline";
import { ArrowUpIcon, XIcon } from "@starlight/icons";
import { type EditorHandle, insertQuote, MarkdownEditor } from "@starlight/markdown/editor";
import { useStore } from "@starlight/store";
import { cn, IconButton, ScrollArea } from "@starlight/ui";
import { type ReactNode, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { copiedMessageIn } from "#renderer/features/messages/copied-message.ts";
import { useFollowLink } from "#renderer/features/references/use-follow-link.ts";
import { useMentions } from "#renderer/features/references/use-mentions.tsx";
import { borderedDropTargetStyle } from "#renderer/lib/drop-target.ts";
import { useFileDrop } from "#renderer/lib/file-drop.tsx";
import { changeDraftLater, type ChatDraft, joinBlocks, returnToDraft } from "./chat-drafts.ts";
import { COMPOSER_FRAME, COMPOSER_SCROLL } from "./composer-frame.ts";
import { ComposerImages } from "./composer-images.tsx";
import { ComposerNotice, type NoticeSide } from "./composer-notice.tsx";
import { DELIVERY_LABELS, enterDelivery } from "./delivery.ts";
import { DraftImageViewer } from "./draft-image-viewer.tsx";
import {
  deleteDraftImages,
  loadDraftImages,
  queueAddition,
  readDraftImages,
  saveDraftImages,
  useDraftImages,
  useIsAdding,
} from "./draft-images.ts";
import { referencesTo, toDraftText, toSentText, withoutReferencesTo } from "./image-references.ts";
import { StopButton } from "./stop-button.tsx";
import { useImageReferences } from "./use-image-references.tsx";
import { useReadMessage } from "./use-read-message.ts";

const ESCAPE = ["Escape"];

const messageOf = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));

interface Addition {
  readonly imageIds: ReadonlyArray<string>;
  readonly toText: () => string;
}

export interface ComposerHandle {
  readonly focus: () => void;
  readonly quote: (markdown: string) => void;
}

interface Props {
  readonly projectId: string | null;
  readonly workingProjectId?: string | null;
  readonly draft: ChatDraft;
  readonly placeholder: string;
  readonly suggestion?: string | null;
  readonly onStop?: (() => void) | undefined;
  readonly autoFocus?: boolean;
  readonly prefersSteer?: boolean;
  readonly canSteer?: boolean;
  readonly keepsDraft?: boolean;
  readonly actions?: ReactNode;
  readonly noticeSide?: NoticeSide;
  readonly onCancel?: (() => void) | undefined;
  readonly onEditPrevious?: (() => void) | undefined;
  readonly onDismissSuggestion?: (() => void) | undefined;
  readonly onSubmit: (prompt: ChatPrompt, steer: boolean) => Promise<unknown>;
  readonly ref?: Ref<ComposerHandle> | undefined;
}

export const Composer = ({
  projectId,
  workingProjectId = projectId,
  draft,
  placeholder,
  suggestion = null,
  onStop,
  autoFocus = false,
  prefersSteer = false,
  canSteer = true,
  keepsDraft = false,
  actions,
  noticeSide = "top",
  onCancel,
  onEditPrevious,
  onDismissSuggestion,
  onSubmit,
  ref,
}: Props) => {
  const text = useStore(draft.text);
  const error = useStore(draft.error);
  const sending = useStore(draft.sending);
  const images = useDraftImages(draft);
  const adding = useIsAdding(draft);
  const savedDelivery = useStore(enterDelivery);
  const delivery = !canSteer ? "queue" : prefersSteer ? "steer" : savedDelivery;
  const [generation, setGeneration] = useState(0);
  const [focusRequests, setFocusRequests] = useState(0);
  const [viewedId, setViewedId] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const editor = useRef<EditorHandle>(null);
  const readMessage = useReadMessage(projectId);
  const references = useImageReferences(images);
  const linkBase = workingProjectId === null ? null : projectBase(workingProjectId);
  const mentions = useMentions(
    { projectId, relativeTo: projectId === null ? null : projectBase(projectId) },
    { linkBase, pinned: references.choices, grouped: true },
  );
  const followLink = useFollowLink(linkBase);
  const imageIds = images?.map(({ id }) => id) ?? [];
  const sentText = toSentText(text, imageIds);
  const blank = sentText === "" && imageIds.length === 0;
  const ready = images !== null && !blank && !sending && !adding;
  const failedSend = error?.failedSend;
  const canRetry = failedSend?.text === text && failedSend.imageIds.join() === imageIds.join();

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

  const send = (steer: boolean) => {
    if (!ready) return;
    const changeLater = changeDraftLater(draft);
    const takenIds = keepsDraft ? [] : imageIds;
    draft.sending.set(true);
    draft.error.set(null);
    if (!keepsDraft) {
      draft.text.set("");
      draft.images.set([]);
      setGeneration((count) => count + 1);
    }
    readDraftImages(images)
      .then((contents) => onSubmit({ text: sentText, images: contents }, steer))
      .then(() => deleteDraftImages(takenIds))
      .catch((cause: unknown) => {
        changeLater(takenIds, () => {
          if (!keepsDraft) returnToDraft(draft, text, imageIds);
          draft.error.set({ message: messageOf(cause), failedSend: { text, imageIds, steer } });
        });
        requestFocus();
      })
      .finally(() => draft.sending.set(false));
  };

  const submit = (withCommand = false) => send((delivery === "steer") !== withCommand);

  const dismissError = () => {
    draft.error.set(null);
    requestFocus();
  };

  const addLater = (
    add: () => Promise<Addition>,
    appendText: (before: string, text: string) => string,
    place?: Placement,
  ) => {
    const changeLater = changeDraftLater(draft);
    draft.error.set(null);
    const addition = queueAddition(draft, () =>
      add()
        .then(({ imageIds: added, toText }) => {
          let inserted = "";
          changeLater(added, () => {
            draft.images.set([...draft.images.get(), ...added]);
            const addedText = toText();
            if (editor.current) inserted = addedText;
            else if (addedText !== "") draft.text.set(appendText(draft.text.get(), addedText));
          });
          return inserted;
        })
        .catch((cause: unknown) => {
          changeLater([], () => draft.error.set({ message: messageOf(cause) }));
          return "";
        }),
    );
    editor.current?.insertLater(addition, place);
  };

  const addImages = (files: ReadonlyArray<File>) => {
    const add = async () => {
      const added = await saveDraftImages(draft, files);
      return { imageIds: added, toText: () => referencesTo(added, draft.images.get()) };
    };
    addLater(add, appendInline);
  };

  const pasteMessage = (data: DataTransfer) => {
    const copied = copiedMessageIn(data);
    if (!copied) return false;
    const add = async () => {
      const message = await readMessage(copied.location);
      if (!message) return { imageIds: [], toText: () => copied.text };
      const added = await loadDraftImages(draft, message.imageLoads);
      return { imageIds: added, toText: () => toDraftText(message.text, added) };
    };
    addLater(add, joinBlocks, replaceSelected);
    return true;
  };

  useFileDrop(form, addImages);

  const follow = (url: string) => {
    const imageId = imageReferenceKeyOf(url);
    if (imageId === undefined) followLink(url);
    else setViewedId(imageId);
  };

  const removeImage = (removed: string) => {
    draft.error.set(null);
    draft.images.set(draft.images.get().filter((id) => id !== removed));
    draft.text.set(withoutReferencesTo(draft.text.get(), removed));
    deleteDraftImages([removed]);
  };

  return (
    <>
      <form
        ref={form}
        inert={keepsDraft && sending}
        className={cn(COMPOSER_FRAME, borderedDropTargetStyle)}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {images?.length ? (
          <ComposerImages images={images} onOpen={setViewedId} onRemove={removeImage} />
        ) : null}
        <ScrollArea {...COMPOSER_SCROLL}>
          <MarkdownEditor
            key={generation}
            ref={editor}
            value={text}
            label="Message"
            variant="message"
            className="min-h-12 chat-text"
            placeholder={placeholder}
            suggestion={images?.length === 0 && !sending && !adding ? suggestion : null}
            onDismissSuggestion={onDismissSuggestion}
            autoFocus={autoFocus || generation > 0}
            extensions={[mentions.extension, references.extension]}
            onChange={(read) => {
              draft.text.set(read());
              draft.error.set(null);
            }}
            onPasteData={pasteMessage}
            onPasteFiles={addImages}
            onSubmit={submit}
            onCancel={onCancel ?? onStop}
            onUpWhenEmpty={imageIds.length === 0 ? onEditPrevious : undefined}
            onFollowLink={follow}
          />
        </ScrollArea>
        {mentions.element}
        {references.element}
        <div className="flex items-center justify-end gap-1">
          {actions}
          {onCancel ? (
            <IconButton type="button" icon={XIcon} label="Cancel" shortcut={ESCAPE} onClick={onCancel} />
          ) : null}
          {onStop ? <StopButton shortcut={ESCAPE} onClick={onStop} /> : null}
          {onStop && blank ? null : (
            <IconButton
              type="submit"
              icon={ArrowUpIcon}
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
        <ComposerNotice
          side={noticeSide}
          message={error.message}
          onRetry={canRetry ? () => send(failedSend.steer) : undefined}
          onDismiss={dismissError}
        />
      ) : null}
    </>
  );
};
