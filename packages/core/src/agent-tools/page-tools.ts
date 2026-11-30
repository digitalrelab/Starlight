import { CHAT_PAGE_WIDTH, PAGE_THEME, type PagePreview } from "@starlight/contracts";
import { Effect, Schema } from "effect";
import { toAgentImage } from "#agent-image.ts";
import type { AgentToolResult } from "#ports.ts";
import { defineTool, text, ToolFailed } from "./tool.ts";

const MIN_WIDTH = 320;
const MAX_WIDTH = 1600;

const PageId = Schema.String.annotate({ description: "The ID from start_page." });

const Html = Schema.NonEmptyString.annotate({
  description: [
    "The page, with all its CSS and JavaScript inline. Nothing loads from the network, so draw images as inline SVG or embed them as data URLs, and don't use libraries or web fonts. Storage, alerts and links to other pages don't work.",
    `The frame fills the chat's width and fits the page's height, so make the page work from ${MIN_WIDTH}px wide, let its content set its height, and never use vh units. It sits on the chat's background with no border or padding. Give html and body a background only if the design needs one, and then add padding too.`,
    `Pages follow Starlight's light or dark theme. Unless the design needs its own look, style it with these CSS variables: ${Object.keys(PAGE_THEME).join(", ")}.`,
  ].join("\n\n"),
});

const Width = Schema.Int.annotate({
  description: `How wide the screenshot is, in CSS pixels. Defaults to ${CHAT_PAGE_WIDTH}, the chat's usual width.`,
}).check(Schema.isBetween({ minimum: MIN_WIDTH, maximum: MAX_WIDTH }));

const Edits = Schema.NonEmptyArray(
  Schema.Struct({
    find: Schema.NonEmptyString.annotate({
      description: "The exact text to replace, with enough around it that it appears only once.",
    }),
    replace: Schema.String.annotate({ description: "The new text, or nothing to delete the old text." }),
  }),
);

const previewReport = ({ height, logs, screenshot }: PagePreview, width: number): AgentToolResult => ({
  content: [
    {
      _tag: "Text",
      text: [
        `The page is ${height}px tall at ${width}px wide.`,
        logs.length === 0 ? "It logged nothing." : `It logged:\n${logs.join("\n")}`,
      ].join("\n\n"),
    },
    toAgentImage(screenshot.mediaType, screenshot.content),
  ],
  failed: false,
});

export const startPageTool = defineTool(
  "start_page",
  "Start an interactive HTML page in the chat, like a mockup, diagram, chart or demo. The user sees its title while you work on it. Call this by itself, before you plan or write the page, and wait for its ID. Never put it in a script with create_page or edit_page. Then use create_page, or edit_page if you set from, and finish with show_page.",
  Schema.Struct({
    title: Schema.NonEmptyString.annotate({ description: "A short name, like “Pricing page”." }),
    from: Schema.optionalKey(
      Schema.String.annotate({
        description:
          "The ID of a page the user has seen, to change it or show it again. The new page starts as a copy of it.",
      }),
    ),
  }),
  ({ pages }, { from }, stepId) =>
    Effect.gen(function* () {
      if (stepId === null) return yield* new ToolFailed({ message: "Starlight couldn't start the page." });
      yield* pages.start(stepId);
      const started = `The page's ID is ${stepId}.`;
      if (from === undefined) return text(started);
      return yield* pages.copy(stepId, from).pipe(
        Effect.as(text(`${started} It's a copy of ${from}.`)),
        Effect.catch(({ message }) =>
          Effect.succeed(text(`${started} It's empty, because ${from} couldn't be copied. ${message}`)),
        ),
      );
    }),
  (_chat, { title }) => Effect.succeed({ _tag: "Page", title }),
);

export const pageTools = [
  defineTool(
    "create_page",
    "Create a page you started. You get its height, console output and a screenshot. The user can't see it until you call show_page. If it fails its check or anything looks wrong, fix it with edit_page instead of sending it all again.",
    Schema.Struct({ page: PageId, html: Html, width: Schema.optionalKey(Width) }),
    ({ pages }, { page, html, width = CHAT_PAGE_WIDTH }) =>
      Effect.map(pages.write(page, html, width), (preview) => previewReport(preview, width)),
  ),
  defineTool(
    "edit_page",
    "Change parts of a page you started, without sending the rest, and get the same results as create_page. Use this whenever most of the page stays the same. Edits apply in order. If one can't be made, none are. If you don't have the page's exact HTML, get it with read_page first.",
    Schema.Struct({ page: PageId, edits: Edits, width: Schema.optionalKey(Width) }),
    ({ pages }, { page, edits, width = CHAT_PAGE_WIDTH }) =>
      Effect.map(pages.edit(page, edits, width), (preview) => previewReport(preview, width)),
  ),
  defineTool(
    "read_page",
    "Get a page's HTML, or list the pages the user has seen in this chat, oldest first.",
    Schema.Struct({
      page: Schema.optionalKey(
        Schema.String.annotate({ description: "The page's ID. Leave it out to list the pages." }),
      ),
    }),
    ({ pages }, { page }) =>
      page === undefined
        ? Effect.map(pages.shown, (shown) =>
            text(shown.map(({ id, title }) => `- ${title} (ID: ${id})`).join("\n") || "No pages."),
          )
        : Effect.map(pages.read(page), (html) => text(html)),
  ),
  defineTool(
    "show_page",
    "Show the user a page you created, where you started it. They can use it right there or open it larger, so don't describe or repeat what's on it. To change it after this, start a new page from it.",
    Schema.Struct({ page: PageId }),
    ({ pages }, { page }) => Effect.as(pages.show(page), text("The user can see the page.")),
  ),
];
