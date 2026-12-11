import type { Reference } from "@starlight/client";
import { ContextMenu } from "@starlight/ui";
import { type ReactNode, useState } from "react";
import { ChatImageItems } from "#renderer/features/agent/chat-image-items.tsx";
import { chatImageAt } from "#renderer/features/agent/chat-image-target.ts";
import { ChatMenuItems } from "#renderer/features/agent/chat-menu-items.tsx";
import { LinkedEntryItems } from "#renderer/features/entry-actions/located-entry-items.tsx";
import type { ChatImage } from "#renderer/features/export/export-formats.ts";
import { linkedReferenceAt } from "#renderer/features/references/linked-references.ts";
import { MissingItem } from "#renderer/features/references/missing-item.tsx";
import { useChatReference } from "#renderer/features/references/use-reference.ts";

type Target =
  | { readonly _tag: "Reference"; readonly reference: Reference }
  | { readonly _tag: "ChatImage"; readonly image: ChatImage };

const targetAt = (eventTarget: EventTarget): Target | null => {
  const image = chatImageAt(eventTarget);
  if (image) return { _tag: "ChatImage", image };
  const reference = linkedReferenceAt(eventTarget);
  return reference && { _tag: "Reference", reference };
};

const LinkedChatItems = ({ id }: { readonly id: string }) => {
  const { chat, unresolved } = useChatReference(id);
  if (chat) return <ChatMenuItems chat={chat} />;
  return unresolved ? <MissingItem /> : null;
};

const TargetItems = ({ target }: { readonly target: Target }) => {
  if (target._tag === "ChatImage") return <ChatImageItems image={target.image} />;
  const { reference } = target;
  return reference._tag === "Entry" ? (
    <LinkedEntryItems entry={reference.ref} />
  ) : (
    <LinkedChatItems id={reference.id} />
  );
};

export const TargetMenu = ({ children }: { readonly children: ReactNode }) => {
  const [target, setTarget] = useState<Target | null>(null);
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        render={<div className="contents" />}
        onContextMenu={(event) => {
          const found = targetAt(event.target);
          if (found) setTarget(found);
          else event.preventBaseUIHandler();
        }}
      >
        {children}
      </ContextMenu.Trigger>
      <ContextMenu.Popup>{target ? <TargetItems target={target} /> : null}</ContextMenu.Popup>
    </ContextMenu.Root>
  );
};
