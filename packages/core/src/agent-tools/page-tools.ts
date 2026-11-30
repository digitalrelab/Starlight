import { PAGE_THEME } from "@starlight/contracts";
import { Effect, Schema } from "effect";
import { toAgentImage } from "#agent-image.ts";
import { defineTool, text, ToolFailed } from "./tool.ts";

const MAX_HTML_LENGTH = 512 * 1024;
const DEFAULT_WIDTH = 760;
const MIN_WIDTH = 320;
const MAX_WIDTH = 1600;

const PageId = Schema.String.annotate({ description: "The ID from start_page." });

const Html = Schema.NonEmptyString.annotate({
  description: [
    "The page, with all its CSS and JavaScript inline. Nothing loads from the network, so draw images as inline SVG or embed them as data URLs, and don't use libraries or web fonts. Storage, alerts and links to other pages don't work.",
    `The frame fills the chat's width and fits the page's height, so make the page work from ${MIN_WIDTH}px wide, let its content set its height, and never use vh units. It sits on the chat's background with no border or padding. Give html and body a background only if the design needs one, and then add padding too.`,
    `Pages follow Starlight's light or dark theme. Unless the design needs its own look, style it with these CSS variables: ${Object.keys(PAGE_THEME).join(", ")}.`,
  ].join("\n\n"),
}).check(Schema.isMaxLength(MAX_HTML_LENGTH));

const Width = Schema.Int.annotate({
  description: `How wide the screenshot is, in CSS pixels. Defaults to ${DEFAULT_WIDTH}, about the chat's width.`,
}).check(Schema.isBetween({ minimum: MIN_WIDTH, maximum: MAX_WIDTH }));

export const startPageTool = defineTool(
  "start_page",
  "Start an interactive HTML page in the chat, like a mockup, diagram, chart or demo. The user sees its title while you create it. Call this by itself, before you plan or write the page, and wait for its ID. Never put it in a script with create_page. Then use create_page and show_page.",
  Schema.Struct({
    title: Schema.NonEmptyString.annotate({ description: "A short name, like “Pricing page”." }),
  }),
  ({ pages }, _input, stepId) =>
    stepId === null
      ? Effect.fail(new ToolFailed({ message: "Starlight couldn't start the page." }))
      : Effect.as(pages.start(stepId), text(`The page's ID is ${stepId}.`)),
  (_chat, { title }) => Effect.succeed({ _tag: "Page", title }),
);

export const pageTools = [
  defineTool(
    "create_page",
    "Create a page you started. You get its height, console output and a screenshot. The user can't see it until you call show_page. If anything looks wrong, create it again with the same ID.",
    Schema.Struct({ page: PageId, html: Html, width: Schema.optionalKey(Width) }),
    ({ pages }, { page, html, width = DEFAULT_WIDTH }) =>
      Effect.map(pages.create(page, html, width), ({ height, logs, screenshot }) => ({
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
      })),
  ),
  defineTool(
    "show_page",
    "Show the user a page you created, where you started it. They can use it right there or open it larger, so don't describe or repeat what's on it. To change it after this, start a new page.",
    Schema.Struct({ page: PageId }),
    ({ pages }, { page }) => Effect.as(pages.show(page), text("The user can see the page.")),
  ),
];
