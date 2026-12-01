import { createStore } from "@starlight/store";
import { Item } from "@starlight/ui";
import type { DraftError } from "./chat-drafts.ts";
import { Composer } from "./composer.tsx";
import { Message } from "./message.tsx";

const REPLY = `It holds **12 photos** from a weekend trip and a \`notes.md\` with the itinerary:

- Saturday: coastal hike
- Sunday: market and museum

\`\`\`sh
open notes.md
\`\`\``;

const draft = {
  id: "preview",
  text: createStore(""),
  error: createStore<DraftError | null>(null),
  sending: createStore(false),
  images: createStore<ReadonlyArray<string>>([]),
};

export const ChatPreview = () => (
  <Item.Panel inert className="flex flex-col gap-6 bg-surface-sunken">
    <div className="mx-chat-gutter flex flex-col gap-chat-line">
      <Message id="question" role="user" parts={[{ _tag: "Text", text: "What’s in this folder?" }]} />
      <Message
        id="reply"
        role="assistant"
        parts={[
          {
            _tag: "Tool",
            id: "list",
            title: { _tag: "Phrase", verb: "List", object: "**Weekend trip**" },
            status: "done",
          },
          { _tag: "Text", text: REPLY },
        ]}
      />
    </div>
    <Composer projectId={null} draft={draft} placeholder="Reply…" onSubmit={() => Promise.resolve()} />
  </Item.Panel>
);
