import { Delete02Icon, PencilEdit01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChatQueue, withoutLinks } from "@starlight/client";
import { Button, IconButton, ScrollArea } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { memo, type RefObject } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft, returnToDraft } from "./chat-drafts.ts";
import { ComposerTrayTop } from "./composer-tray.tsx";
import type { ComposerHandle } from "./composer.tsx";

interface SharedProps {
  readonly chatId: string;
  readonly composer: RefObject<ComposerHandle | null>;
}

interface RowProps extends SharedProps {
  readonly id: string;
  readonly text: string;
}

const Row = memo(({ chatId, composer, id, text }: RowProps) => {
  const { mutations } = useStarlight();
  const removal = mutations.removeQueuedMessage(chatId);
  const remove = useMutation({ ...removal, meta: { failure: "Couldn’t delete the message" } });
  const edit = useMutation({
    ...removal,
    onSuccess: (removed) => {
      if (!removed) return;
      returnToDraft(chatDraft(chatId), text);
      composer.current?.focus();
    },
    meta: { failure: "Couldn’t edit the message" },
  });
  const disabled = remove.isPending || edit.isPending;

  return (
    <li className="group/queued flex h-8 items-center gap-2 rounded-md pr-1 pl-2.5 hover:bg-neutral-subtle-hovered">
      <span className="min-w-0 flex-1 truncate">{withoutLinks(text)}</span>
      <span className="flex shrink-0 opacity-0 transition-opacity group-focus-within/queued:opacity-100 group-hover/queued:opacity-100">
        <IconButton
          size="sm"
          icon={PencilEdit01Icon}
          label="Edit"
          disabled={disabled}
          onClick={() => edit.mutate(id)}
        />
        <IconButton
          size="sm"
          icon={Delete02Icon}
          label="Delete"
          disabled={disabled}
          onClick={() => remove.mutate(id)}
        />
      </span>
    </li>
  );
});

const ResumeButton = ({ chatId }: { readonly chatId: string }) => {
  const { mutations } = useStarlight();
  const { mutate: resume, isPending } = useMutation({
    ...mutations.resumeQueue(),
    meta: { failure: "Couldn’t resume the queue" },
  });
  return (
    <Button disabled={isPending} onClick={() => resume(chatId)}>
      Resume
    </Button>
  );
};

interface Props extends SharedProps {
  readonly queue: ChatQueue;
}

export const QueueList = ({ queue: { messages, paused }, ...props }: Props) => (
  <section aria-label="Queued messages" className="flex max-h-[min(14rem,30dvh)] flex-col p-1.5">
    <ComposerTrayTop className="text-subtle">
      <header className="flex h-control shrink-0 items-center justify-between pl-2.5">
        <h2 className="text-sm text-subtlest">{paused ? "Queue paused" : "Up next"}</h2>
        {paused ? <ResumeButton chatId={props.chatId} /> : null}
      </header>
      <ScrollArea>
        <ol>
          {messages.map(({ id, text }) => (
            <Row key={id} {...props} id={id} text={text} />
          ))}
        </ol>
      </ScrollArea>
    </ComposerTrayTop>
  </section>
);
