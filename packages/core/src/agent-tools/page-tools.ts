import { FileId, MAX_PAGE_HEIGHT, PAGE_THEME } from "@starlight/contracts";
import { Effect, Schema } from "effect";
import { toAgentImage } from "#agent-image.ts";
import { ChatPages } from "#chat-pages.ts";
import { phrase, plain, text, tool, ToolFailed } from "./tool.ts";

const MAX_HTML_LENGTH = 512 * 1024;
const DEFAULT_WIDTH = 760;

const Html = Schema.NonEmptyString.annotate({
  description: [
    "The page, with all its CSS and JavaScript inline. Nothing loads from the network, so draw images as inline SVG or embed them as data URLs, and don't use libraries or web fonts. Storage, alerts and links to other pages don't work.",
    "The frame fits the page's width and height, so let the content set the height, never use vh units, and make it work from 320px wide. It sits on the chat's background with no border or padding. Give html and body a background only if the design needs one, and then add padding too.",
    `Pages follow Starlight's light or dark theme. Unless the design needs its own look, style it with these CSS variables: ${Object.keys(PAGE_THEME).join(", ")}.`,
  ].join("\n\n"),
}).check(Schema.isMaxLength(MAX_HTML_LENGTH));

const Width = Schema.Int.annotate({
  description: `How wide the screenshot is, in CSS pixels. Defaults to ${DEFAULT_WIDTH}, about the chat's width.`,
}).check(Schema.isBetween({ minimum: 320, maximum: 1600 }));

const Height = Schema.Int.annotate({ description: "The height create_page gave." }).check(
  Schema.isBetween({ minimum: 1, maximum: MAX_PAGE_HEIGHT }),
);

export const makePageTools = Effect.gen(function* () {
  const pages = yield* ChatPages;

  return [
    tool(
      "create_page",
      "Create an interactive HTML page to show in the chat, like a mockup, diagram, chart or demo. You get its ID, its height, what it logged and a screenshot. The user can't see it until you call show_page. If anything looks wrong, create a corrected page first.",
      Schema.Struct({ html: Html, width: Schema.optionalKey(Width) }),
      phrase("Create", "a page"),
      ({ id: chatId }, { html, width = DEFAULT_WIDTH }) =>
        Effect.map(pages.create(chatId, html, width), ({ id, height, logs, screenshot }) => ({
          content: [
            {
              _tag: "Text",
              text: [
                `Page ${id} is ${height}px tall at ${width}px wide.`,
                logs.length === 0 ? "It logged nothing." : `It logged:\n${logs.join("\n")}`,
              ].join("\n\n"),
            },
            toAgentImage(screenshot.mediaType, screenshot.content),
          ],
          failed: false,
        })),
      { action: "Page", startsEarly: true },
    ),
    tool(
      "show_page",
      "Show a page from create_page in the chat, where this call is. The user can use it right there or open it larger, so don't describe or repeat what's on it.",
      Schema.Struct({
        page: FileId.annotate({ description: "The page's ID." }),
        title: Schema.NonEmptyString.annotate({ description: "A short name, like “Pricing page”." }),
        height: Height,
      }),
      (_chat, { title }) => Effect.succeed(phrase("Show", plain(title))),
      (chat, { page }) =>
        pages.check(chat.id, page).pipe(
          Effect.mapError(() => new ToolFailed({ message: "This chat has no page with that ID." })),
          Effect.as(text("The user can see the page.")),
        ),
      { action: "Page", page: ({ page, title, height }) => ({ file: page, title, height }) },
    ),
  ];
});
