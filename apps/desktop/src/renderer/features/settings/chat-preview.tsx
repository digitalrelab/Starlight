import { Item } from "@starlight/ui";
import { Composer } from "#renderer/features/agent/composer.tsx";
import { Message } from "#renderer/features/agent/transcript.tsx";
import { defineStore } from "#renderer/lib/store.ts";

const REPLY = `It holds **12 photos** from a weekend trip and a \`notes.md\` with the itinerary:

- Saturday: coastal hike
- Sunday: market and museum

\`\`\`sh
open notes.md
\`\`\``;

const draft = defineStore("");

export const ChatPreview = () => (
  <Item.Panel inert className="flex flex-col gap-6 bg-surface-sunken">
    <Message id="question" role="user" parts={[{ _tag: "Text", text: "What’s in this folder?" }]} />
    <Message
      id="reply"
      role="assistant"
      parts={[
        { _tag: "Tool", id: "list", title: "Listed **Weekend trip**", status: "done" },
        { _tag: "Text", text: REPLY },
      ]}
    />
    <Composer projectId={null} draft={draft} placeholder="Reply…" onSubmit={() => Promise.resolve()} />
  </Item.Panel>
);
