import { PAGE_STYLE } from "@starlight/contracts";
import { PageMessage } from "#shared/pages.ts";

const FRAME_STYLE = "html { height: auto !important; min-height: 0 !important; }";

const SCRIPT = `
(() => {
  const send = (type, value) => parent.postMessage({ type, value }, "*");
  new ResizeObserver(([entry]) => send("${PageMessage.height}", entry.borderBoxSize[0].blockSize))
    .observe(document.documentElement);
  addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !event.defaultPrevented) send("${PageMessage.escape}");
  });
})();
`;

export const PAGE_HEAD = Buffer.from(
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${PAGE_STYLE}${FRAME_STYLE}</style><script>${SCRIPT}</script>`,
);
