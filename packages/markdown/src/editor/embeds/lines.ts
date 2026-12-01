import { syntaxTree } from "@codemirror/language";
import {
  type EditorState,
  StateField,
  type Text,
  type Transaction,
  type TransactionSpec,
} from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { type EditorHandle, type Placement, replaceSelected } from "@starlight/editor";
import { linkPartsOf, markdownEmbed } from "@starlight/markdown-syntax";
import { belowLine } from "#editor/below-line.ts";
import { type HostedLink, inlineLinkOf } from "#editor/hosted-links.ts";

export const EMBED_OPENER = "![";

export const insertEmbed = (from: number, to: number, url: string): TransactionSpec => {
  const embed = markdownEmbed(url);
  return {
    changes: { from, to, insert: embed },
    selection: { anchor: from + embed.length },
    scrollIntoView: true,
  };
};

export const insertEmbedsLater = (editor: EditorHandle, urls: Promise<ReadonlyArray<string>>) =>
  editor.insertLater(
    urls.then((ready) => ready.map(markdownEmbed).join("\n")),
    belowLine,
  );

const replaceKeepingEmbedLines: Placement = (state, selected, text) => {
  const { doc } = state;
  const { from, to } = selected;
  const breakUnlessBlank = (start: number, end: number) =>
    state.sliceDoc(start, end).trim() === "" ? "" : "\n\n";
  const lastLine = text.slice(text.lastIndexOf("\n") + 1);
  const before = text.startsWith(EMBED_OPENER) ? breakUnlessBlank(doc.lineAt(from).from, from) : "";
  const after = lastLine.startsWith(EMBED_OPENER) ? breakUnlessBlank(to, doc.lineAt(to).to) : "";
  return replaceSelected(state, selected, before + text + after);
};

export const insertMarkdownLater = (editor: EditorHandle, markdown: Promise<string>) =>
  editor.insertLater(markdown, replaceKeepingEmbedLines);

interface Range {
  readonly from: number;
  readonly to: number;
}

export interface EmbedLine extends Range {
  readonly link: HostedLink;
  readonly target: Range;
  readonly fillsLine: boolean;
}

export interface Embeds {
  readonly openings: ReadonlyArray<number>;
  readonly lines: ReadonlyArray<EmbedLine>;
  readonly blocks: ReadonlyArray<EmbedLine>;
  readonly textAt: number | undefined;
}

export type EmbedsField = StateField<Embeds>;

const openingsIn = (doc: Text, from: number, to: number) => {
  const text = doc.sliceString(from, to);
  const openings: Array<number> = [];
  for (
    let at = text.indexOf(EMBED_OPENER);
    at !== -1;
    at = text.indexOf(EMBED_OPENER, at + EMBED_OPENER.length)
  )
    openings.push(from + at);
  return openings;
};

const openingsAfter = (openings: ReadonlyArray<number>, { changes, newDoc }: Transaction) => {
  const touched: Array<{ readonly from: number; readonly to: number }> = [];
  changes.iterChangedRanges((_fromA, _toA, from, to) =>
    touched.push({ from: Math.max(0, from - 1), to: to + 1 }),
  );
  const kept = openings
    .map((at) => changes.mapPos(at, 1))
    .filter((at) => !touched.some(({ from, to }) => from <= at && at <= to));
  const found = touched.flatMap(({ from, to }) => openingsIn(newDoc, from, to + EMBED_OPENER.length));
  return [...new Set([...kept, ...found])].sort((a, b) => a - b);
};

const embedAt = (state: EditorState, opening: number): EmbedLine | undefined => {
  const image = syntaxTree(state).resolveInner(opening, 1).parent;
  const paragraph = image?.parent;
  if (image?.name !== "Image" || image.from !== opening || paragraph?.name !== "Paragraph") return undefined;
  const { from, to } = state.doc.lineAt(opening);
  if (image.to > to) return undefined;
  const isBlank = (start: number, end: number) => state.sliceDoc(start, end).trim() === "";
  if (!isBlank(Math.max(from, paragraph.from), image.from) || !isBlank(image.to, to)) return undefined;
  const link = inlineLinkOf(state, image);
  const target = linkPartsOf(image)?.destination;
  return link && target
    ? {
        from,
        to,
        link,
        target: { from: target.from, to: target.to },
        fillsLine: isBlank(from, image.from),
      }
    : undefined;
};

const lineStart = (state: EditorState, pos: number) => state.doc.lineAt(pos).from;

const textAtIn = (
  state: EditorState,
  lines: ReadonlyArray<EmbedLine>,
  shown: number | undefined,
): number | undefined => {
  const { main } = state.selection;
  const start = lineStart(state, main.head);
  if (shown !== undefined && lineStart(state, shown) === start) return start;
  const isInside = ({ from, to }: Range) =>
    from <= main.from && main.to <= to && main.to - main.from < to - from;
  return !main.empty && lines.some(isInside) ? start : undefined;
};

const embedsOf = (
  openings: ReadonlyArray<number>,
  lines: ReadonlyArray<EmbedLine>,
  textAt: number | undefined,
): Embeds => ({
  openings,
  lines,
  textAt,
  blocks: lines.filter(({ from, fillsLine }) => fillsLine && from !== textAt),
});

export const embedsField = (recognizes: (url: string) => boolean): EmbedsField => {
  const linesIn = (state: EditorState, openings: ReadonlyArray<number>) =>
    openings.flatMap((opening) => {
      const line = embedAt(state, opening);
      return line && recognizes(line.link.url) ? [line] : [];
    });

  return StateField.define<Embeds>({
    create: (state) => {
      const openings = openingsIn(state.doc, 0, state.doc.length);
      const lines = linesIn(state, openings);
      return embedsOf(openings, lines, textAtIn(state, lines, undefined));
    },
    update: (embeds, transaction) => {
      const { changes, docChanged, selection, startState, state } = transaction;
      const isStale = docChanged || syntaxTree(state) !== syntaxTree(startState);
      if (!isStale && !selection) return embeds;
      const openings = docChanged ? openingsAfter(embeds.openings, transaction) : embeds.openings;
      const lines = isStale ? linesIn(state, openings) : embeds.lines;
      const shown = embeds.textAt === undefined ? undefined : changes.mapPos(embeds.textAt, -1);
      const textAt = textAtIn(state, lines, shown);
      return isStale || textAt !== embeds.textAt ? embedsOf(openings, lines, textAt) : embeds;
    },
  });
};

export const embedAround = (embeds: ReadonlyArray<EmbedLine>, pos: number) =>
  embeds.find(({ from, to }) => from <= pos && pos <= to);

export const caretOf = (state: EditorState) => {
  const { ranges, main } = state.selection;
  return ranges.length === 1 && main.empty && state.facet(EditorView.editable) ? main.head : undefined;
};

export const caretBlock = (state: EditorState, field: EmbedsField) => {
  const caret = caretOf(state);
  return caret === undefined ? undefined : embedAround(state.field(field).blocks, caret);
};
