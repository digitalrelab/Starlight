import type { Reference } from "@starlight/client";
import { ChatImageItems } from "#renderer/features/agent/chat-image-items.tsx";
import { chatImageTarget } from "#renderer/features/agent/chat-image-target.ts";
import { ChatMenuItems } from "#renderer/features/agent/chat-menu-items.tsx";
import { LinkedEntryItems } from "#renderer/features/entry-actions/located-entry-items.tsx";
import { linkedReferenceTarget } from "#renderer/features/references/linked-references.ts";
import { MissingItem } from "#renderer/features/references/missing-item.tsx";
import { useChatReference } from "#renderer/features/references/use-reference.ts";
import { menuTargetItems } from "#renderer/lib/target-menu.tsx";

const LinkedChatItems = ({ id }: { readonly id: string }) => {
  const { chat, unresolved } = useChatReference(id);
  if (chat) return <ChatMenuItems chat={chat} />;
  return unresolved ? <MissingItem /> : null;
};

const LinkedReferenceItems = ({ reference }: { readonly reference: Reference }) =>
  reference._tag === "Entry" ? (
    <LinkedEntryItems entry={reference.ref} />
  ) : (
    <LinkedChatItems id={reference.id} />
  );

export const MENU_TARGETS = [
  menuTargetItems(linkedReferenceTarget, (reference) => <LinkedReferenceItems reference={reference} />),
  menuTargetItems(chatImageTarget, (image) => <ChatImageItems image={image} />),
];
