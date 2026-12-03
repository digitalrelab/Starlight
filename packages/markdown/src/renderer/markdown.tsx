import type { SyntaxNode } from "@lezer/common";
import {
  autolinkTextOf,
  autolinkUrl,
  CONTAINERS,
  decodeEntity,
  inlineCodeOf,
  isLinkableUrl,
  linkPartsOf,
  ownLineImages,
  type References,
  referencesOf,
  safeUrl,
  type Target,
  targetOf,
  unescape,
} from "@starlight/markdown-syntax";
import { cn } from "cn";
import { createElement, Fragment, memo, type ReactNode, useState } from "react";
import type { GroupLinks } from "#link-groups.ts";
import { CodeBlock, loadHighlighting, type RenderCodeAction } from "./code-block.tsx";
import { createIncrementalParser } from "./parse.ts";

export interface RenderedLink {
  readonly url: string;
  readonly label: ReactNode;
}

export type RenderLink = (link: RenderedLink) => ReactNode | undefined;

export interface LinkGroups {
  readonly recognizes: (url: string) => boolean;
  readonly group: GroupLinks;
  readonly render: (links: ReadonlyArray<RenderedLink>) => ReactNode;
}

export type RenderEmbed = (embed: {
  readonly url: string;
  readonly label: string;
  readonly fallback: ReactNode;
}) => ReactNode | undefined;

interface Renderers {
  readonly renderLink?: RenderLink | undefined;
  readonly renderEmbed?: RenderEmbed | undefined;
  readonly renderCodeAction?: RenderCodeAction | undefined;
  readonly linkGroups?: LinkGroups | undefined;
}

interface Source extends Renderers {
  readonly text: string;
  readonly references: References;
  readonly linksDisabled: boolean;
  readonly plain: boolean;
}

const HIDDEN = new Set([
  "CodeInfo",
  "CodeMark",
  "Comment",
  "CommentBlock",
  "EmphasisMark",
  "HeaderMark",
  "LinkMark",
  "LinkReference",
  "LinkTitle",
  "ListMark",
  "ProcessingInstruction",
  "ProcessingInstructionBlock",
  "QuoteMark",
  "StrikethroughMark",
  "TableDelimiter",
  "TaskMarker",
]);

const HEADINGS: Readonly<Record<string, `h${1 | 2 | 3 | 4 | 5 | 6}`>> = {
  ATXHeading1: "h1",
  ATXHeading2: "h2",
  ATXHeading3: "h3",
  ATXHeading4: "h4",
  ATXHeading5: "h5",
  ATXHeading6: "h6",
  SetextHeading1: "h1",
  SetextHeading2: "h2",
};

const TEXT_BLOCKS = new Set([...Object.keys(HEADINGS), "Paragraph", "Task"]);

const FORMATS: Readonly<Record<string, "em" | "strong" | "del">> = {
  Emphasis: "em",
  StrongEmphasis: "strong",
  Strikethrough: "del",
};

const BLANK_LINE = /\n[ \t>]*\n/;
const LINE_BREAK = /\n/g;

const textOf = (source: Source, { from, to }: SyntaxNode) => source.text.slice(from, to);

const childrenOf = (node: SyntaxNode) => {
  const children: Array<SyntaxNode> = [];
  for (let child = node.firstChild; child; child = child.nextSibling) children.push(child);
  return children;
};

const visibleChildrenOf = (node: SyntaxNode) => childrenOf(node).filter(({ name }) => !HIDDEN.has(name));

const labelOf = (target: Target, node: SyntaxNode, source: Source) => {
  const content = inline(node, { ...source, linksDisabled: true }, target.from, target.to);
  return content.length > 0 ? content : target.url;
};

const linkSource = (node: SyntaxNode, target: Target, source: Source) => {
  if (linkPartsOf(node)?.destination) return textOf(source, node);
  const mark = node.name === "Image" ? "!" : "";
  return `${mark}[${source.text.slice(target.from, target.to)}](<${target.url}>)`;
};

const hosted = (key: number, markdown: string, content: ReactNode) => (
  <span key={key} data-markdown={markdown}>
    {content}
  </span>
);

const groupsIn = (node: SyntaxNode, source: Source, from: number, to: number) => {
  const { text, references, linkGroups, linksDisabled } = source;
  if (!linkGroups || linksDisabled) return [];
  const links = node.getChildren("Link").flatMap((child) => {
    if (child.from < from || child.to > to) return [];
    const target = targetOf(child, text, references);
    return target && linkGroups.recognizes(target.url)
      ? [{ from: child.from, to: child.to, node: child, target }]
      : [];
  });
  return linkGroups
    .group(links, (start, end) => text.slice(start, end))
    .filter((group) => group.links.length > 1)
    .map((group) => ({
      ...group,
      markdown: group.links.map((each) => linkSource(each.node, each.target, source)).join(" "),
      content: linkGroups.render(
        group.links.map((each) => ({
          url: each.target.url,
          label: labelOf(each.target, each.node, source),
        })),
      ),
    }));
};

const inline = (node: SyntaxNode, source: Source, from = node.from, to = node.to) => {
  const nodes: Array<ReactNode> = [];
  const groups = groupsIn(node, source, from, to);
  let position = from;
  for (let child = node.firstChild; child; child = child.nextSibling) {
    const { from: start } = child;
    if (child.to <= position || start >= to) continue;
    if (start > position) nodes.push(source.text.slice(position, start));
    const group = groups.find((each) => each.from === start);
    nodes.push(group ? hosted(start, group.markdown, group.content) : inlineElement(child, source));
    position = (group ?? child).to;
  }
  if (to > position) nodes.push(source.text.slice(position, to));
  return nodes;
};

const anchor = (key: number, url: string, children: ReactNode, { linksDisabled }: Source) => {
  const href = linksDisabled ? undefined : safeUrl(url);
  return href ? (
    <a key={key} href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ) : (
    <Fragment key={key}>{children}</Fragment>
  );
};

const brackets = (node: SyntaxNode, source: Source) => {
  const parts = linkPartsOf(node);
  if (!parts) return textOf(source, node);
  return (
    <Fragment key={node.from}>
      {source.text.slice(node.from, parts.from)}
      {inline(node, source, parts.from, parts.to)}
      {source.text.slice(parts.to, node.to)}
    </Fragment>
  );
};

const link = (node: SyntaxNode, source: Source) => {
  const target = targetOf(node, source.text, source.references);
  if (!target) return brackets(node, source);
  const label = labelOf(target, node, source);
  const rendered = source.linksDisabled ? undefined : source.renderLink?.({ url: target.url, label });
  return rendered === undefined
    ? anchor(node.from, target.url, label, source)
    : hosted(node.from, linkSource(node, target, source), rendered);
};

const inlineCode = (node: SyntaxNode, source: Source) => {
  const code = inlineCodeOf(node, (from, to) => source.text.slice(from, to));
  const content = source.plain ? code : <code key={node.from}>{code}</code>;
  return isLinkableUrl(code) ? anchor(node.from, code, content, source) : content;
};

const autolink = (node: SyntaxNode, source: Source) => {
  const text = autolinkTextOf(node, source.text);
  return anchor(node.from, autolinkUrl(text), text, source);
};

const inlineElement = (node: SyntaxNode, source: Source): ReactNode => {
  const { name, from } = node;
  if (HIDDEN.has(name)) return null;
  const format = FORMATS[name];
  if (format) return createElement(source.plain ? Fragment : format, { key: from }, inline(node, source));
  switch (name) {
    case "InlineCode":
      return inlineCode(node, source);
    case "Link":
    case "Image":
      return link(node, source);
    case "Autolink":
      return autolink(node, source);
    case "URL":
      return anchor(from, autolinkUrl(textOf(source, node)), textOf(source, node), source);
    case "HardBreak":
      return source.plain ? " " : <br key={from} />;
    case "Escape":
      return textOf(source, node).slice(1);
    case "Entity":
      return decodeEntity(textOf(source, node));
    default:
      return node.firstChild ? <Fragment key={from}>{inline(node, source)}</Fragment> : textOf(source, node);
  }
};

const countLineBreaks = (text: string) => text.match(LINE_BREAK)?.length ?? 0;

const codeOf = (node: SyntaxNode, source: Source) => {
  let code = "";
  let previous: SyntaxNode | undefined;
  for (const piece of node.getChildren("CodeText")) {
    if (previous) code += "\n".repeat(countLineBreaks(source.text.slice(previous.to, piece.from)));
    code += textOf(source, piece);
    previous = piece;
  }
  return code.replace(/\n+$/, "");
};

const languageIn = (info: string) => info.trim().split(/\s/, 1)[0] || undefined;

const languageOf = (node: SyntaxNode, source: Source) => {
  const info = node.getChild("CodeInfo");
  return info ? languageIn(textOf(source, info)) : undefined;
};

export const prepareMarkdown = (value: string) => {
  const languages = new Set<string>();
  createIncrementalParser()(value).iterate({
    enter: ({ name, from, to }) => {
      const language = name === "CodeInfo" ? languageIn(value.slice(from, to)) : undefined;
      if (language) languages.add(language);
    },
  });
  return Promise.all([...languages].map(loadHighlighting));
};

const contentEnd = (node: SyntaxNode): number => {
  if (!CONTAINERS.has(node.name)) return node.to;
  const last = visibleChildrenOf(node).at(-1);
  return last ? contentEnd(last) : node.to;
};

const isSpread = (nodes: ReadonlyArray<SyntaxNode>, source: Source) =>
  nodes.some((node, index) => {
    const previous = nodes[index - 1];
    return previous !== undefined && BLANK_LINE.test(source.text.slice(contentEnd(previous), node.from));
  });

const isLoose = (items: ReadonlyArray<SyntaxNode>, source: Source) =>
  isSpread(items, source) || items.some((item) => isSpread(visibleChildrenOf(item), source));

const paragraphOf = (key: number, content: ReactNode, isTight: boolean) =>
  isTight ? <Fragment key={key}>{content}</Fragment> : <p key={key}>{content}</p>;

const renderEmbeds = (paragraph: SyntaxNode, source: Source) => {
  const { text, references, renderEmbed } = source;
  if (!renderEmbed) return [];
  return ownLineImages(paragraph, text, references).flatMap(({ image, target, from, to }) => {
    const content = renderEmbed({
      url: target.url,
      label: unescape(text.slice(target.from, target.to)),
      fallback: link(image, source),
    });
    return content === undefined ? [] : [{ from, to, content, markdown: linkSource(image, target, source) }];
  });
};

const paragraph = (node: SyntaxNode, source: Source, isTight: boolean) => {
  const nodes: Array<ReactNode> = [];
  const addText = (from: number, to: number) => {
    if (from < to) nodes.push(paragraphOf(from, inline(node, source, from, to), isTight));
  };
  let position = node.from;
  for (const { from, to, content, markdown } of renderEmbeds(node, source)) {
    addText(position, from);
    nodes.push(
      <div key={from} data-embed="" data-markdown={markdown}>
        {content}
      </div>,
    );
    position = to;
  }
  addText(position, node.to);
  return <Fragment key={node.from}>{nodes}</Fragment>;
};

const task = (node: SyntaxNode, source: Source, isTight: boolean) => {
  const marker = node.getChild("TaskMarker");
  const checked = marker !== null && /x/i.test(textOf(source, marker));
  return paragraphOf(
    node.from,
    <>
      <input type="checkbox" checked={checked} disabled readOnly />
      {inline(node, source, marker?.to)}
    </>,
    isTight,
  );
};

const items = (list: SyntaxNode, source: Source) => {
  const listItems = list.getChildren("ListItem");
  const isTight = !isLoose(listItems, source);
  return listItems.map((item) => {
    const children = visibleChildrenOf(item);
    return (
      <li key={item.from} data-task={children[0]?.name === "Task" ? "" : undefined}>
        {children.map((child) => {
          if (child.name === "Paragraph") return paragraph(child, source, isTight);
          if (child.name === "Task") return task(child, source, isTight);
          return block(child, source);
        })}
      </li>
    );
  });
};

const orderedList = (node: SyntaxNode, source: Source) => {
  const mark = node.firstChild?.getChild("ListMark");
  const start = mark ? Number.parseInt(textOf(source, mark), 10) : 1;
  return (
    <ol key={node.from} start={start === 1 ? undefined : start}>
      {items(node, source)}
    </ol>
  );
};

const alignmentOf = (cell: string) => {
  const left = cell.startsWith(":");
  const right = cell.endsWith(":");
  if (left && right) return "center";
  if (right) return "right";
  return left ? "left" : undefined;
};

const alignmentsOf = (delimiter: string) =>
  delimiter
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => alignmentOf(cell.trim()));

const cellsOf = (row: SyntaxNode) => {
  const cells: Array<SyntaxNode | null> = [];
  let pending: SyntaxNode | null = null;
  for (const child of childrenOf(row)) {
    if (child.name === "TableCell") {
      pending = child;
    } else if (child.name === "TableDelimiter") {
      if (child.from > row.from || pending) cells.push(pending);
      pending = null;
    }
  }
  if (pending) cells.push(pending);
  return cells;
};

const table = (node: SyntaxNode, source: Source) => {
  const header = node.getChild("TableHeader");
  const delimiter = node.getChild("TableDelimiter");
  const alignments = delimiter ? alignmentsOf(textOf(source, delimiter)) : [];
  const row = (line: SyntaxNode, Cell: "th" | "td") => {
    const cells = cellsOf(line);
    return (
      <tr key={line.from}>
        {alignments.map((textAlign, index) => {
          const cell = cells[index];
          return (
            <Cell key={index} style={textAlign ? { textAlign } : undefined}>
              {cell ? inline(cell, source) : null}
            </Cell>
          );
        })}
      </tr>
    );
  };
  return (
    <div key={node.from} data-table="">
      <table>
        {header ? <thead>{row(header, "th")}</thead> : null}
        <tbody>{node.getChildren("TableRow").map((line) => row(line, "td"))}</tbody>
      </table>
    </div>
  );
};

const blocks = (node: SyntaxNode, source: Source) =>
  visibleChildrenOf(node).map((child) => block(child, source));

const block = (node: SyntaxNode, source: Source): ReactNode => {
  const { name, from } = node;
  const heading = HEADINGS[name];
  if (heading) return createElement(heading, { key: from }, inline(node, source));
  switch (name) {
    case "Paragraph":
      return paragraph(node, source, false);
    case "Blockquote":
      return <blockquote key={from}>{blocks(node, source)}</blockquote>;
    case "BulletList":
      return <ul key={from}>{items(node, source)}</ul>;
    case "OrderedList":
      return orderedList(node, source);
    case "FencedCode":
    case "CodeBlock":
      return (
        <CodeBlock
          key={from}
          code={codeOf(node, source)}
          language={languageOf(node, source)}
          renderAction={source.renderCodeAction}
        />
      );
    case "HorizontalRule":
      return <hr key={from} />;
    case "Table":
      return table(node, source);
    case "HTMLBlock":
      return <p key={from}>{textOf(source, node)}</p>;
    default:
      return null;
  }
};

const hasSameEntries = (a: References, b: References) => {
  if (a.size !== b.size) return false;
  for (const [key, value] of a) if (b.get(key) !== value) return false;
  return true;
};

const useDocument = (value: string, renderers: Renderers) => {
  const [parse] = useState(createIncrementalParser);
  const tree = parse(value);
  const references = referencesOf(tree, value);
  return { tree, source: { text: value, references, linksDisabled: false, plain: false, ...renderers } };
};

interface BlockProps {
  readonly node: SyntaxNode;
  readonly text: string;
  readonly source: Source;
}

const Block = memo(
  ({ node, source }: BlockProps) => block(node, source),
  (previous, next) =>
    previous.text === next.text &&
    previous.source.renderLink === next.source.renderLink &&
    previous.source.renderEmbed === next.source.renderEmbed &&
    previous.source.renderCodeAction === next.source.renderCodeAction &&
    previous.source.linkGroups === next.source.linkGroups &&
    hasSameEntries(previous.source.references, next.source.references),
);

export interface MarkdownProps extends Renderers {
  readonly value: string;
  readonly className?: string;
}

export const Markdown = memo(({ value, className, ...renderers }: MarkdownProps) => {
  const { tree, source } = useDocument(value, renderers);
  return (
    <div className={cn("markdown", className)}>
      {visibleChildrenOf(tree.topNode).map((node) => (
        <Block key={node.from} node={node} text={textOf(source, node)} source={source} />
      ))}
    </div>
  );
});

const findLastTextBlock = (node: SyntaxNode): SyntaxNode | undefined => {
  if (TEXT_BLOCKS.has(node.name)) return node;
  for (let child = node.lastChild; child; child = child.prevSibling) {
    const found = findLastTextBlock(child);
    if (found) return found;
  }
  return undefined;
};

export const MarkdownPreview = memo(({ value, className }: Pick<MarkdownProps, "value" | "className">) => {
  const { tree, source } = useDocument(value, {});
  const last = findLastTextBlock(tree.topNode);
  return last ? (
    <span className={className}>{inline(last, { ...source, linksDisabled: true, plain: true })}</span>
  ) : null;
});
