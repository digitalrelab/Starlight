import { StopIcon } from "@hugeicons-pro/core-solid-rounded";
import { ArrowUp02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { MarkdownEditor } from "@starlight/markdown/editor";
import { type Store, useStore } from "@starlight/store";
import { Button, Icon, IconButton, Kbd, ScrollArea } from "@starlight/ui";
import { type ReactNode, type Ref, useImperativeHandle, useState } from "react";
import { useFollowLink } from "#renderer/features/references/use-follow-link.ts";
import { useMentions } from "#renderer/features/references/use-mentions.tsx";
import { returnToDraft } from "./chat-drafts.ts";
import { DELIVERIES, DELIVERY_LABELS, type Delivery, enterDelivery } from "./delivery.ts";

const STOP_ICON_SIZE = 12;
const STOP_SHORTCUT = ["Escape"];
const ENTER_SHORTCUT = ["Enter"];
const COMMAND_ENTER_SHORTCUT = ["Meta", "Enter"];

const projectBase = (id: string | null) => (id === null ? null : ({ _tag: "Project", id } as const));

export interface ComposerHandle {
  readonly focus: () => void;
}

interface Props {
  readonly projectId: string | null;
  readonly workingProjectId?: string | null;
  readonly draft: Store<string>;
  readonly placeholder: string;
  readonly onStop?: (() => void) | undefined;
  readonly autoFocus?: boolean;
  readonly actions?: ReactNode;
  readonly onSubmit: (text: string, steer: boolean) => Promise<unknown>;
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
  const text = useStore(draft);
  const withEnter = useStore(enterDelivery);
  const withCommandEnter = withEnter === "queue" ? "steer" : "queue";
  const [generation, setGeneration] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mentions = useMentions({ projectId, relativeTo: projectBase(projectId) }, workingProjectId);
  const followLink = useFollowLink(projectBase(workingProjectId));
  const blank = text.trim() === "";
  const ready = !blank && !pending;

  const recreateEditor = () => setGeneration((count) => count + 1);
  useImperativeHandle(ref, () => ({ focus: recreateEditor }), []);

  const submit = (delivery: Delivery) => {
    if (!ready) return;
    setPending(true);
    setError(null);
    draft.set("");
    recreateEditor();
    onSubmit(text.trim(), delivery === "steer")
      .catch((cause: unknown) => {
        returnToDraft(draft, text);
        recreateEditor();
        setError(cause instanceof Error ? cause.message : String(cause));
      })
      .finally(() => setPending(false));
  };

  return (
    <div className="flex flex-col gap-2">
      <form
        className="relative flex flex-col gap-2 rounded-xl border border-default bg-surface-raised p-3 shadow-xs"
        onSubmit={(event) => {
          event.preventDefault();
          submit(withEnter);
        }}
      >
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
            onChange={(read) => draft.set(read())}
            onSubmit={(withCommand) => submit(withCommand ? withCommandEnter : withEnter)}
            onCancel={onStop}
            onFollowLink={followLink}
          />
        </ScrollArea>
        {mentions.element}
        <div className="flex flex-wrap items-center justify-end gap-1">
          {actions}
          {onStop ? (
            <>
              <IconButton
                type="button"
                icon={<Icon icon={StopIcon} size={STOP_ICON_SIZE} />}
                label="Stop"
                shortcut={STOP_SHORTCUT}
                className="bg-danger text-danger highlighted:bg-danger-hovered not-aria-pressed:highlighted:text-danger"
                onClick={onStop}
              />
              {blank ? null : (
                <div className="flex gap-1">
                  {DELIVERIES.map((delivery) => (
                    <Button
                      key={delivery}
                      intent={delivery === withEnter ? "secondary" : "ghost"}
                      disabled={!ready}
                      onClick={() => submit(delivery)}
                    >
                      {DELIVERY_LABELS[delivery]}
                      <Kbd shortcut={delivery === withEnter ? ENTER_SHORTCUT : COMMAND_ENTER_SHORTCUT} />
                    </Button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <IconButton type="submit" icon={ArrowUp02Icon} label="Send" disabled={!ready} />
          )}
        </div>
      </form>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
};
