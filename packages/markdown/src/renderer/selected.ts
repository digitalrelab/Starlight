import { autolinkUrl, blockquote, parser } from "@starlight/markdown-syntax";

const LIST = "ul, ol";
const EMBED = "[data-embed]";
const WHOLE = `pre, ${LIST}, [data-table]`;
const TEXT_BLOCK = `p, h1, h2, h3, h4, h5, h6, blockquote, ${WHOLE}`;
const BLOCK = `${TEXT_BLOCK}, hr, ${EMBED}`;
const SCOPE = `${TEXT_BLOCK}, .markdown, li, th, td`;
const MATCH_BOUNDARY = `${SCOPE}, br`;

const MAY_BE_SYNTAX = /[\\`*_~&[]/;
const DELIMITERS = new Set(["CodeMark", "EmphasisMark", "StrikethroughMark"]);
const SEQUENCES = new Set(["Entity", "Escape"]);
const MID_LINE = ".";

const NUMBER_MARKER = /^(\d{1,9})(?=[.)](?:\s|$))/gm;
const LINE_MARKER = /^(?=(?:#{1,6}|[-+*])(?:\s|$)|>)/gm;
const AROUND_BREAK = /[^\S\n]*\n[^\S\n]*/g;
const OUTER_SPACE = /^(\s*)(.*?)(\s*)$/s;
const UNESCAPED_PIPE = /(?<=(?:^|[^\\])(?:\\\\)*)\|/g;
const NEEDS_BRACKETS = /[\s()]/;

const ALIGNMENTS: Readonly<Record<string, string>> = { left: ":---", center: ":---:", right: "---:" };

const escaped = (text: string) => {
  if (!MAY_BE_SYNTAX.test(text)) return text;
  const source = MID_LINE + text;
  const positions: Array<number> = [];
  parser.parse(source).iterate({
    enter: ({ name, from, to, node }) => {
      if (DELIMITERS.has(name)) for (let at = from; at < to; at++) positions.push(at);
      else if (SEQUENCES.has(name)) positions.push(from);
      else if ((name === "Link" || name === "Image") && node.getChild("URL") && node.firstChild)
        positions.push(node.firstChild.to - 1);
    },
  });
  let result = "";
  let copiedTo = MID_LINE.length;
  for (const position of positions) {
    result += `${source.slice(copiedTo, position)}\\`;
    copiedTo = position;
  }
  return result + source.slice(copiedTo);
};

const tidied = (content: string) => content.replace(AROUND_BREAK, "\n").trim();

const paragraph = (content: string) =>
  tidied(content).replace(NUMBER_MARKER, "$1\\").replace(LINE_MARKER, "\\");

const marked = (mark: string, content: string) => {
  const [, before = "", inner = "", after = ""] = OUTER_SPACE.exec(content) ?? [];
  return inner === "" ? content : before + mark + inner + mark + after;
};

const fenceAround = (code: string, shortest: number) => {
  const longest = (code.match(/`+/g) ?? []).reduce((length, run) => Math.max(length, run.length), 0);
  return "`".repeat(Math.max(shortest, longest + 1));
};

const inlineCode = (code: string) => {
  if (code.trim() === "") return code;
  const fence = fenceAround(code, 1);
  const pad = /^`|`$|^ .* $/.test(code) ? " " : "";
  return fence + pad + code + pad + fence;
};

const codeBlock = (code: string, language = "") => {
  const content = code.replace(/^\n+|\n+$/g, "");
  if (content === "") return "";
  const fence = fenceAround(content, 3);
  return `${fence}${language}\n${content}\n${fence}`;
};

const hanging = (marker: string, content: string) =>
  marker + content.replace(/\n(?=[^\n])/g, `\n${" ".repeat(marker.length)}`);

const tableRow = (cells: ReadonlyArray<string>) => `| ${cells.join(" | ")} |`;

const rangeOf = (node: Node) => {
  const range = document.createRange();
  range.selectNodeContents(node);
  return range;
};

const createReader = (range: Range) => {
  const textIn = (node: Node): string => {
    if (!range.intersectsNode(node)) return "";
    if (!(node instanceof Text)) return Array.from(node.childNodes, textIn).join("");
    const { startContainer, startOffset, endContainer, endOffset } = range;
    return node.data.slice(
      node === startContainer ? startOffset : 0,
      node === endContainer ? endOffset : undefined,
    );
  };

  const hasText = (node: Node) => textIn(node).trim() !== "";

  const hosted = (element: HTMLElement, markdown: string) =>
    element.textContent === "" || textIn(element) !== "" ? markdown : "";

  const link = (element: Element) => {
    const url = element.getAttribute("href") ?? "";
    const text = textIn(element);
    const label = inline(element.childNodes);
    if (label.trim() === "") return label;
    if (autolinkUrl(text) === url) return element.firstElementChild ? label : text;
    return `[${label}](${NEEDS_BRACKETS.test(url) ? `<${url}>` : url})`;
  };

  const inlineElement = (element: HTMLElement) => {
    const { markdown } = element.dataset;
    if (markdown !== undefined) return hosted(element, markdown);
    switch (element.localName) {
      case "a":
        return link(element);
      case "br":
        return "\\\n";
      case "code":
        return inlineCode(textIn(element));
      case "del":
        return marked("~~", inline(element.childNodes));
      case "em":
        return marked("*", inline(element.childNodes));
      case "strong":
        return marked("**", inline(element.childNodes));
      default:
        return inline(element.childNodes);
    }
  };

  const inline = (nodes: Iterable<Node>): string => {
    let result = "";
    let text = "";
    for (const node of nodes) {
      if (node instanceof Text) text += textIn(node);
      else if (node instanceof HTMLElement && range.intersectsNode(node)) {
        result += escaped(text) + inlineElement(node);
        text = "";
      }
    }
    return result + escaped(text);
  };

  const listItem = (item: Element, marker: string, separator: string) => {
    const content = blocksIn(item).join(separator);
    const ownsText = [...item.childNodes].some(
      (child) => !(child instanceof Element && child.matches(LIST)) && hasText(child),
    );
    if (!ownsText) return content;
    const checkbox = item.querySelector<HTMLInputElement>(":scope > input, :scope > p > input");
    const task = checkbox ? `[${checkbox.checked ? "x" : " "}] ` : "";
    return hanging(marker, task + content);
  };

  const list = (element: Element) => {
    const separator = element.querySelector(":scope > li > p") ? "\n\n" : "\n";
    const start = element instanceof HTMLOListElement ? element.start : undefined;
    return Array.from(element.children, (item, index) =>
      listItem(item, start === undefined ? "- " : `${start + index}. `, separator),
    )
      .filter((item) => item !== "")
      .join(separator);
  };

  const table = (element: Element) => {
    const [header, ...body] = element.querySelectorAll("tr");
    if (!header || !hasText(element)) return "";
    const whole = createReader(rangeOf(element));
    const cellsOf = (row: Element) =>
      Array.from(row.children, (cell) =>
        whole.inline(cell.childNodes).replace(/\s+/g, " ").trim().replace(UNESCAPED_PIPE, "\\|"),
      );
    const alignments = Array.from(header.children, (cell) =>
      cell instanceof HTMLElement ? (ALIGNMENTS[cell.style.textAlign] ?? "---") : "---",
    );
    return [cellsOf(header), alignments, ...body.filter(hasText).map(cellsOf)].map(tableRow).join("\n");
  };

  const block = (element: HTMLElement): string => {
    const { localName } = element;
    const { markdown, language } = element.dataset;
    if (markdown !== undefined) return hosted(element, markdown);
    switch (localName) {
      case "blockquote": {
        const content = blocksIn(element).join("\n\n");
        return content && blockquote(content);
      }
      case "div":
        return table(element);
      case "hr":
        return "---";
      case "ol":
      case "ul":
        return list(element);
      case "p":
        return paragraph(inline(element.childNodes));
      case "pre":
        return codeBlock(textIn(element.querySelector("code") ?? element), language);
      default: {
        const content = tidied(inline(element.childNodes));
        return content && `${"#".repeat(Number(localName.slice(1)))} ${content}`;
      }
    }
  };

  const blocksIn = (parent: Element): ReadonlyArray<string> => {
    const blocks: Array<string> = [];
    let run: Array<Node> = [];
    const endRun = () => {
      blocks.push(paragraph(inline(run)));
      run = [];
    };
    for (const child of parent.childNodes) {
      if (child instanceof HTMLElement && child.matches(BLOCK)) {
        endRun();
        if (range.intersectsNode(child)) blocks.push(block(child));
      } else run.push(child);
    }
    endRun();
    return blocks.filter((each) => each !== "");
  };

  return { block, blocksIn, inline };
};

export const rangeWithin = (range: Range, node: Node) => {
  const within = rangeOf(node);
  if (range.compareBoundaryPoints(Range.START_TO_START, within) > 0)
    within.setStart(range.startContainer, range.startOffset);
  if (range.compareBoundaryPoints(Range.END_TO_END, within) < 0)
    within.setEnd(range.endContainer, range.endOffset);
  return within;
};

export const matchRangesIn = (root: Element, pattern: RegExp) => {
  const ranges: Array<Range> = [];
  const pieces: Array<{ node: Text; start: number }> = [];
  let text = "";
  const read = (node: Node) => {
    if (node instanceof Text && node.length) {
      pieces.push({ node, start: text.length });
      text += node.data;
    } else if (node instanceof Element && node.matches(EMBED)) {
      text += "\n";
    } else if (node instanceof Element && !node.hasAttribute("data-code-action")) {
      const block = node.matches(MATCH_BOUNDARY);
      if (block) text += "\n";
      node.childNodes.forEach(read);
      if (block) text += "\n";
    }
  };
  read(root);
  let index = 0;
  const pointAt = (offset: number) => {
    while ((pieces[index + 1]?.start ?? Infinity) <= offset) index++;
    return pieces[index];
  };
  for (const match of text.matchAll(pattern)) {
    const end = match.index + match[0].length;
    const first = pointAt(match.index);
    const last = pointAt(end - 1);
    if (!first || !last) continue;
    const range = new Range();
    range.setStart(first.node, match.index - first.start);
    range.setEnd(last.node, end - last.start);
    ranges.push(range);
  }
  return ranges;
};

const findLine = (range: Range, node: Node, fromEnd: boolean): DOMRect | undefined => {
  if (!range.intersectsNode(node)) return undefined;
  if (node instanceof Element && getComputedStyle(node).userSelect === "none") return undefined;
  const isEmbed = node instanceof Element && node.matches(EMBED);
  if (isEmbed || node instanceof Text) {
    const lines = [...rangeWithin(range, node).getClientRects()].filter(({ width }) => width > 0);
    return fromEnd && !isEmbed ? lines.at(-1) : lines[0];
  }
  const children = [...node.childNodes];
  for (const child of fromEnd ? children.reverse() : children) {
    const line = findLine(range, child, fromEnd);
    if (line) return line;
  }
  return undefined;
};

export const firstLineIn = (range: Range) => findLine(range, range.commonAncestorContainer, false);

export const lastLineIn = (range: Range) => findLine(range, range.commonAncestorContainer, true);

export const markdownIn = (range: Range) => {
  const { commonAncestorContainer: container } = range;
  const element = container instanceof Element ? container : container.parentElement;
  const scope = element?.closest<HTMLElement>(SCOPE);
  if (!scope) return "";
  const { block, blocksIn } = createReader(range);
  return scope.matches(WHOLE) ? block(scope) : blocksIn(scope).join("\n\n");
};
