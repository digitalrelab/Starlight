import { type ChatMessage, imagesIn } from "@starlight/contracts";
import { Effect, Iterable, RegExp as Pattern, Schema } from "effect";
import { ChatImages } from "#chat-images.ts";
import { collapseWhitespace } from "#collapse-whitespace.ts";
import { isUpdate } from "#process-updates.ts";
import { messageText } from "./message-text.ts";
import { phrase, plain, Position, text, tool, ToolFailed } from "./tool.ts";

const SEARCH_LIMIT = 20;
const EXCERPT_LENGTH = 300;
const LENGTH_BEFORE_MATCH = 100;
const READ_LENGTH = 20_000;

const senderOf = (message: ChatMessage) => {
  if (message.role === "user") return "User";
  return isUpdate(message) ? "Starlight" : "You";
};

const excerptAround = (body: string, match: number) => {
  const start = Math.max(0, match - LENGTH_BEFORE_MATCH);
  const end = start + EXCERPT_LENGTH;
  return `${start > 0 ? "…" : ""}${body.slice(start, end).toWellFormed()}${end < body.length ? "…" : ""}`;
};

const readFrom = (body: string, offset: number) => {
  if (body === "") return text("This message has no text.");
  if (offset > body.length) return text(`This message has ${body.length} characters.`, true);
  const end = Math.min(offset - 1 + READ_LENGTH, body.length);
  const section = body.slice(offset - 1, end).toWellFormed();
  if (offset === 1 && end === body.length) return text(section);
  const next = end < body.length ? ` Call read_message with offset ${end + 1} to continue.` : "";
  return text(`${section}\n\n[Characters ${offset}–${end} of ${body.length}.${next}]`);
};

function* search(messages: ReadonlyArray<ChatMessage>, query: string) {
  const pattern = new RegExp(Pattern.escape(collapseWhitespace(query)), "iu");
  for (const [index, message] of [...messages.entries()].toReversed()) {
    const body = collapseWhitespace(messageText(message.parts));
    const match = body.search(pattern);
    if (body === "" || match === -1) continue;
    const sentAt = new Date(message.createdAt).toISOString();
    const number = index + 1;
    yield { number, line: `${number}. ${senderOf(message)}, ${sentAt}: ${excerptAround(body, match)}` };
  }
}

export const makeMessageTools = Effect.gen(function* () {
  const images = yield* ChatImages;

  return [
    tool(
      "search_messages",
      `Find messages in this chat, newest first, ${SEARCH_LIMIT} at a time. They include your current reply and everything from before the context was compacted. You can see your commands and edits, but not command output or the contents of files you read.`,
      Schema.Struct({
        text: Schema.optionalKey(
          Schema.String.annotate({
            description: "Text the messages contain, ignoring case. Leave it out to list them all.",
          }),
        ),
        before: Schema.optionalKey(
          Position.annotate({ description: "Only find messages before this message number." }),
        ),
      }),
      (_chat, input) => {
        const query = plain(input.text ?? "");
        return Effect.succeed(
          query === "" ? phrase("List", "messages") : phrase("Search", `messages for “${query}”`),
        );
      },
      (chat, { before = Infinity, ...input }) =>
        Effect.map(chat.messages, (messages) => {
          const matches = search(messages.slice(0, before - 1), input.text ?? "");
          const found = [...Iterable.take(matches, SEARCH_LIMIT + 1)];
          if (found.length === 0) return text("No messages found.");
          const lines = found.slice(0, SEARCH_LIMIT).map(({ line }) => line);
          const next = found[SEARCH_LIMIT];
          const more = next ? [`…and more. Set before to ${next.number + 1} to see them.`] : [];
          return text([...lines, ...more].join("\n"));
        }),
    ),
    tool(
      "read_message",
      `Read a message in this chat, or view one of its images. Text comes back ${READ_LENGTH} characters at a time.`,
      Schema.Struct({
        message: Position.annotate({ description: "The message's number from search_messages." }),
        offset: Schema.optionalKey(
          Position.annotate({ description: "The character to start at, counting from 1." }),
        ),
        image: Schema.optionalKey(
          Position.annotate({ description: "The number of an image to view, like 2 for [Image 2]." }),
        ),
      }),
      (_chat, { image }) =>
        Effect.succeed(phrase("Read", image === undefined ? "an earlier message" : "an earlier image")),
      (chat, { message: number, offset = 1, image }) =>
        Effect.gen(function* () {
          const message = (yield* chat.messages)[number - 1];
          if (!message)
            return yield* new ToolFailed({
              message: "There's no message with this number. Find it with search_messages.",
            });
          if (image === undefined) return readFrom(messageText(message.parts), offset);
          const stored = imagesIn(message.parts)[image - 1];
          if (!stored)
            return yield* new ToolFailed({ message: "This message has no image with this number." });
          const content = yield* images.readForAgent(chat.id, stored.file);
          return { content: [content], failed: content._tag !== "Image" };
        }),
    ),
  ];
});
