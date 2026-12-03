import type { Reference } from "@starlight/client";
import { ContextMenu } from "@starlight/ui";
import { type ReactNode, useState } from "react";
import { ChatMenuItems } from "#renderer/features/agent/chat-menu-items.tsx";
import { LinkedEntryItems } from "#renderer/features/entry-actions/located-entry-items.tsx";
import { linkedReferenceAt } from "#renderer/features/references/linked-references.ts";
import { useChatReference } from "#renderer/features/references/use-reference.ts";

const LinkedChatItems = ({ id }: { readonly id: string }) => {
  const { chat } = useChatReference(id);
  return chat ? <ChatMenuItems chat={chat} /> : null;
};

const LinkedItems = ({ reference }: { readonly reference: Reference }) =>
  reference._tag === "Entry" ? (
    <LinkedEntryItems entry={reference.ref} />
  ) : (
    <LinkedChatItems id={reference.id} />
  );

export const LinkMenu = ({ children }: { readonly children: ReactNode }) => {
  const [reference, setReference] = useState<Reference | null>(null);
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        render={<div className="contents" />}
        onContextMenu={(event) => {
          const linked = linkedReferenceAt(event.target);
          if (linked) setReference(linked);
          else event.preventBaseUIHandler();
        }}
      >
        {children}
      </ContextMenu.Trigger>
      <ContextMenu.Popup>{reference ? <LinkedItems reference={reference} /> : null}</ContextMenu.Popup>
    </ContextMenu.Root>
  );
};
