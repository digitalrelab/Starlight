import { PAGE_THEME } from "@starlight/contracts";
import { PageMessage } from "#shared/pages.ts";

const theme = Object.entries(PAGE_THEME)
  .map(([name, value]) => `${name}: ${value};`)
  .join("\n");

const STYLE = `
:root { color-scheme: light dark; ${theme} }
html { height: auto !important; min-height: 0 !important; }
*, ::before, ::after { box-sizing: border-box; }
body { margin: 0; color: var(--text); font: 14px/1.5 var(--font-sans); }
button, input, select, textarea { font: inherit; }
`;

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
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${STYLE}</style><script>${SCRIPT}</script>`,
);
