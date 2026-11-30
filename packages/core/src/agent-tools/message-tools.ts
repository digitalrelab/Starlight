import { type ChatMessage, imagesIn } from "@starlight/contracts";
import { Effect, Schema } from "effect";
import { ChatImages } from "#chat-images.ts";
import { isUpdate } from "#process-updates.ts";
import { messageText } from "./message-text.ts";
import { phrase, plain, text, tool, ToolFailed } from "./tool.ts";

const SEARCH_LIMIT = 20;
const EXCERPT_LENGTH = 300;
const LENGTH_BEFORE_MATCH = 100;
const READ_LENGTH = 20_000;

const Position = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));

const condense = (value: string) => value.replace(/\s+/g, " ").trim();

const senderOf = (message: ChatMessage) => {
  if (message.role === "user") return "User";
  return isUpdate(message) ? "Starlight" : "You";
};

const excerptOf = (body: string, query: string) => {
  const start = Math.max(0, body.toLowerCase().indexOf(query) - LENGTH_BEFORE_MATCH);
  const end = start + EXCERPT_LENGTH;
  return `${start > 0 ? "…" : ""}${body.slice(start, end).toWellFormed()}${end < body.length ? "…" : ""}`;
};

const sectionOf = (body: string, offset: number) => {
  if (body === "") return text("This message has no text.");
  if (offset > body.length) return text(`This message has ${body.length} characters.`, true);
  const end = Math.min(offset - 1 + READ_LENGTH, body.length);
  const section = body.slice(offset - 1, end).toWellFormed();
  if (offset === 1 && end === body.length) return text(section);
  const next = end < body.length ? ` Call read_message with offset ${end + 1} to continue.` : "";
  return text(`${section}\n\n[Characters ${offset}–${end} of ${body.length}.${next}]`);
};

export const makeMessageTools = Effect.gen(function* () {
  const images = yield* ChatImages;

  return [
    tool(
      "search_messages",
      `Find messages in this chat, including any that were compacted and your current reply. Newest first, ${SEARCH_LIMIT} at a time. They include your commands and edits, but not their output or the files you read.`,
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
          const query = condense(input.text ?? "").toLowerCase();
          const found = messages
            .slice(0, before - 1)
            .map((message, index) => ({
              message,
              number: index + 1,
              body: condense(messageText(message.parts)),
            }))
            .filter(({ body }) => body !== "" && body.toLowerCase().includes(query))
            .toReversed();
          if (found.length === 0) return text("No messages found.");
          const shown = found.slice(0, SEARCH_LIMIT);
          const lines = shown.map(
            ({ message, number, body }) =>
              `${number}. ${senderOf(message)}, ${new Date(message.createdAt).toISOString()}: ${excerptOf(body, query)}`,
          );
          const last = shown.at(-1);
          const more =
            last && found.length > shown.length
              ? [`…and more. Set before to ${last.number} to see them.`]
              : [];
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
          if (image === undefined) return sectionOf(messageText(message.parts), offset);
          const stored = imagesIn(message.parts)[image - 1];
          if (!stored)
            return yield* new ToolFailed({ message: "This message has no image with this number." });
          const content = yield* images.readForAgent(chat.id, stored.file);
          return { content: [content], failed: content._tag !== "Image" };
        }),
    ),
  ];
});
