import { embedsIn, Markdown, prepareMarkdown } from "@starlight/markdown";
import { renderToStaticMarkup } from "react-dom/server";

const SKIPPED_LAYERS = new Set(["utilities"]);
const EMBEDDED_FONTS = new Set(['"Geist Variable"', '"Geist Mono Variable"']);
const CSS_URL = /url\((["']?)([^"')]+)\1\)/g;

const DOCUMENT_STYLE = `
html { background: white; }
body { margin: 0; padding: 56px 64px; font: 15px/1.6 var(--font-sans); color: var(--text-color-default); }
.markdown img { max-width: 100%; }
@media print { body { padding: 0; } }
`;

const dataUrlOf = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Can’t read a file."));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

const embedFont = async (rule: CSSFontFaceRule, base: string) => {
  const urls = [...rule.cssText.matchAll(CSS_URL)];
  const embedded = await Promise.all(
    urls.map(async ([, , url = ""]) => {
      const response = await fetch(new URL(url, base));
      if (!response.ok) throw new Error(response.statusText);
      return dataUrlOf(await response.blob());
    }),
  );
  return urls.reduce(
    (text, [match], index) => text.replace(match, `url("${embedded[index]}")`),
    rule.cssText,
  );
};

const textOf = (sheet: CSSStyleSheet) => {
  const base = sheet.href ?? document.baseURI;
  return [...sheet.cssRules].map(async (rule) => {
    if (rule instanceof CSSLayerBlockRule && SKIPPED_LAYERS.has(rule.name)) return "";
    if (rule instanceof CSSFontFaceRule) {
      return EMBEDDED_FONTS.has(rule.style.getPropertyValue("font-family")) ? embedFont(rule, base) : "";
    }
    return rule.cssText;
  });
};

let styles: Promise<string> | undefined;

const documentStyles = () =>
  (styles ??= Promise.all([...document.styleSheets].flatMap(textOf)).then(
    (parts) => parts.join("\n"),
    (error: unknown) => {
      styles = undefined;
      throw error;
    },
  ));

const escapeText = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

export type ReadImage = (url: string) => Promise<Blob | null>;

const embedImages = async (text: string, readImage: ReadImage) => {
  const images = await Promise.all(
    [...new Set(embedsIn(text))].map(async (url) => {
      const image = await readImage(url).catch(() => null);
      return image && ([url, await dataUrlOf(image)] as const);
    }),
  );
  return new Map(images.filter((image) => image !== null));
};

export const markdownDocument = async (text: string, title: string, readImage: ReadImage) => {
  const [style, images] = await Promise.all([
    documentStyles(),
    embedImages(text, readImage),
    prepareMarkdown(text),
  ]);
  const body = renderToStaticMarkup(
    <Markdown
      value={text}
      renderEmbed={({ url, label }) => {
        const image = images.get(url);
        return image && <img src={image} alt={label} />;
      }}
    />,
  );
  return `<!doctype html><html data-color-scheme="light"><head><meta charset="utf-8"><title>${escapeText(title)}</title><style>${style}${DOCUMENT_STYLE}</style></head><body>${body}</body></html>`;
};
