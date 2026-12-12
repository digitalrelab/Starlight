import { syntaxTree } from "@codemirror/language";
import {
  EditorSelection,
  type EditorState,
  Prec,
  RangeSetBuilder,
  type SelectionRange,
  type TransactionSpec,
} from "@codemirror/state";
import {
  type Command,
  Decoration,
  type DecorationSet,
  Direction,
  EditorView,
  keymap,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from "@codemirror/view";
import { markdownLink } from "@starlight/markdown-syntax";
import type { GroupLinks, LinkGroup } from "#link-groups.ts";
import {
  createHosts,
  createLinkHosts,
  type HostedLink,
  inlineLinkOf,
  linkFollowers,
  type PlacedLink,
  sameLink,
  selectedLinks,
} from "./hosted-links.ts";
import type { MentionCard } from "./mention-card.ts";

const CHIP = "md-mention";
const SELECTED_CHIP = `.${CHIP}[data-selected] > *`;
const GROUP = "md-mention-group";

interface MentionGroup {
  readonly links: ReadonlyArray<HostedLink>;
  readonly remove: (index: number) => void;
}

export const isOnMentionGroup = (target: EventTarget | null) =>
  target instanceof Element && target.closest(`.${GROUP}`) !== null;

export const insertLink = (
  state: EditorState,
  from: number,
  to: number,
  label: string,
  url: string,
): TransactionSpec => {
  const link = markdownLink(label, url);
  const spaced = state.sliceDoc(to, to + 1) === " ";
  return {
    changes: { from, to, insert: spaced ? link : `${link} ` },
    selection: { anchor: from + link.length + 1 },
  };
};

type Placed = LinkGroup<PlacedLink>;

const ungrouped = (link: PlacedLink): Placed => ({ from: link.from, to: link.to, links: [link] });

const soleLink = ({ links }: Placed) => (links.length === 1 ? links[0] : undefined);

const sameLinks = (a: ReadonlyArray<HostedLink>, b: ReadonlyArray<HostedLink>) =>
  a.length === b.length &&
  a.every((link, index) => {
    const other = b[index];
    return other !== undefined && sameLink(link, other);
  });

interface ChipKind<Content> {
  readonly className: string;
  readonly same: (a: Content, b: Content) => boolean;
  readonly mount: (element: HTMLElement, content: Content, view: EditorView) => void;
  readonly update: (element: HTMLElement, content: Content, view: EditorView) => void;
  readonly unmount: (element: HTMLElement) => void;
}

class Chip<Content> extends WidgetType {
  constructor(
    readonly kind: ChipKind<Content>,
    readonly content: Content,
    readonly selected: boolean,
  ) {
    super();
  }

  override eq(other: this) {
    return (
      other.kind === this.kind &&
      other.selected === this.selected &&
      this.kind.same(other.content, this.content)
    );
  }

  toDOM(view: EditorView) {
    const element = document.createElement("span");
    element.className = this.kind.className;
    element.toggleAttribute("data-selected", this.selected);
    this.kind.mount(element, this.content, view);
    return element;
  }

  override updateDOM(element: HTMLElement, view: EditorView, from: this) {
    if (from.kind !== this.kind) return false;
    element.toggleAttribute("data-selected", this.selected);
    if (!this.kind.same(from.content, this.content)) this.kind.update(element, this.content, view);
    return true;
  }

  override destroy(element: HTMLElement) {
    this.kind.unmount(element);
  }
}

const linkPlacer =
  (recognizes: (url: string) => boolean, groupLinks: GroupLinks | undefined) =>
  (state: EditorState, ranges: ReadonlyArray<Pick<SelectionRange, "from" | "to">>): ReadonlyArray<Placed> => {
    const placed: Array<PlacedLink> = [];
    for (const { from, to } of ranges) {
      syntaxTree(state).iterate({
        from: groupLinks ? state.doc.lineAt(from).from : from,
        to: groupLinks ? state.doc.lineAt(to).to : to,
        enter: ({ name, node }) => {
          if (name !== "Link") return;
          if (node.from < (placed.at(-1)?.to ?? 0)) return false;
          const link = node.getChild("Image") ? undefined : inlineLinkOf(state, node);
          if (!link) return false;
          const fitsLine = node.to <= state.doc.lineAt(node.from).to;
          if (fitsLine && recognizes(link.url)) placed.push({ ...link, from: node.from, to: node.to });
          return false;
        },
      });
    }
    return groupLinks ? groupLinks(placed, (from, to) => state.sliceDoc(from, to)) : placed.map(ungrouped);
  };

const covered = (selection: EditorSelection, { from, to }: Placed) =>
  selection.ranges.some((range) => range.from <= from && range.to >= to);

const isEditing = (selection: EditorSelection, placed: Placed) => {
  const isInside = (pos: number) => placed.from < pos && pos < placed.to;
  return placed.links.length === 1 && selection.ranges.some(({ from, to }) => isInside(from) || isInside(to));
};

const decorationsOf = (
  selection: EditorSelection,
  placed: ReadonlyArray<Placed>,
  chipOf: (placed: Placed, selected: boolean) => WidgetType,
) => {
  const builder = new RangeSetBuilder<Decoration>();
  for (const each of placed) {
    if (isEditing(selection, each)) continue;
    const widget = chipOf(each, covered(selection, each));
    builder.add(each.from, each.to, Decoration.replace({ widget }));
  }
  return builder.finish();
};

const findSelectedChip = (view: EditorView) => view.contentDOM.querySelector(SELECTED_CHIP);

const plainPress = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey;

interface MentionChipsOptions {
  readonly groupLinks?: GroupLinks | undefined;
  readonly card?: MentionCard | undefined;
}

export const mentionChips = (
  recognizes: (url: string) => boolean,
  { groupLinks, card }: MentionChipsOptions = {},
) => {
  const placedIn = linkPlacer(recognizes, groupLinks);
  const hosts = createLinkHosts<HostedLink>();
  const groups = createHosts<MentionGroup>();

  const toGroup = (
    element: HTMLElement,
    links: ReadonlyArray<HostedLink>,
    view: EditorView,
  ): MentionGroup => ({
    links,
    remove: (index) => {
      const from = view.posAtDOM(element);
      const placed = view.plugin(plugin)?.placed.find((each) => each.from === from)?.links ?? [];
      const link = placed[index];
      if (!link) return;
      const next = placed[index + 1];
      const changes = next
        ? { from: link.from, to: next.from }
        : { from: placed[index - 1]?.to ?? link.from, to: link.to };
      view.dispatch({ changes, userEvent: "delete" });
      if (!element.isConnected) view.focus();
    },
  });

  const single: ChipKind<HostedLink> = { ...hosts, className: CHIP, same: sameLink };
  const group: ChipKind<ReadonlyArray<HostedLink>> = {
    className: `${CHIP} ${GROUP}`,
    same: sameLinks,
    mount: (element, links, view) => groups.mount(element, toGroup(element, links, view)),
    update: (element, links, view) => groups.update(element, toGroup(element, links, view)),
    unmount: groups.unmount,
  };

  const chipOf = (placed: Placed, selected: boolean) => {
    const link = soleLink(placed);
    return link ? new Chip(single, link, selected) : new Chip(group, placed.links, selected);
  };

  const showCard = (view: EditorView, link: PlacedLink | undefined) => {
    if (!card || !link) return false;
    card.show(view, link, findSelectedChip);
    return true;
  };

  class Chips {
    placed: ReadonlyArray<Placed>;
    decorations: DecorationSet;

    constructor(readonly view: EditorView) {
      this.placed = placedIn(view.state, view.visibleRanges);
      this.decorations = decorationsOf(view.state.selection, this.placed, chipOf);
      view.contentDOM.addEventListener("mousedown", this.press, true);
      view.contentDOM.addEventListener("click", this.click, true);
      view.contentDOM.addEventListener("dblclick", this.doubleClick, true);
    }

    update(update: ViewUpdate) {
      const scan =
        update.docChanged ||
        update.viewportChanged ||
        syntaxTree(update.state) !== syntaxTree(update.startState);
      if (scan) this.placed = placedIn(update.state, update.view.visibleRanges);
      if (scan || update.selectionSet)
        this.decorations = decorationsOf(update.state.selection, this.placed, chipOf);
    }

    destroy() {
      this.view.contentDOM.removeEventListener("mousedown", this.press, true);
      this.view.contentDOM.removeEventListener("click", this.click, true);
      this.view.contentDOM.removeEventListener("dblclick", this.doubleClick, true);
    }

    pressed(event: MouseEvent) {
      if (isOnMentionGroup(event.target)) return undefined;
      const host = event.target instanceof Element && event.target.closest(`.${CHIP}`);
      if (!host || !plainPress(event) || !this.view.state.facet(EditorView.editable)) return undefined;
      const from = this.view.posAtDOM(host);
      return this.placed.find((each) => each.from === from);
    }

    readonly press = (event: MouseEvent) => {
      const placed = this.pressed(event);
      if (!placed) return;
      event.preventDefault();
      this.view.focus();
      this.view.dispatch({ selection: { anchor: placed.from, head: placed.to } });
    };

    readonly click = (event: MouseEvent) => {
      const placed = this.pressed(event);
      if (!placed) return;
      event.preventDefault();
      showCard(this.view, soleLink(placed));
    };

    readonly doubleClick = (event: MouseEvent) => {
      const placed = this.pressed(event);
      const link = placed && soleLink(placed);
      const [follow] = this.view.state.facet(linkFollowers);
      if (!link || !follow) return;
      event.preventDefault();
      follow(link.url);
    };
  }

  const plugin = ViewPlugin.fromClass(Chips, {
    decorations: (chips) => chips.decorations,
    provide: (self) =>
      EditorView.atomicRanges.of((view) => view.plugin(self)?.decorations ?? Decoration.none),
  });

  const chipSpanning = (state: EditorState, { from, to }: SelectionRange) =>
    to <= state.doc.lineAt(from).to
      ? placedIn(state, [{ from, to }]).find((each) => each.from === from && each.to === to)
      : undefined;

  const selectCrossed =
    (forwardIn: Direction): Command =>
    (view) => {
      const { main } = view.state.selection;
      if (!main.empty) return false;
      const forward = view.textDirectionAt(main.head) === forwardIn;
      const crossed = EditorSelection.range(main.head, view.moveByChar(main, forward).head);
      if (!chipSpanning(view.state, crossed)) return false;
      view.dispatch({ selection: crossed, scrollIntoView: true, userEvent: "select" });
      return true;
    };

  const selectedLink = ({ state }: EditorView) => {
    const placed = chipSpanning(state, state.selection.main);
    return placed && soleLink(placed);
  };

  const ignoreHeldEnter = EditorView.domEventHandlers({
    keydown: ({ key, repeat }, view) => key === "Enter" && repeat && selectedLink(view) !== undefined,
  });

  const extension = [
    plugin,
    hosts.extension,
    card ? [card.extension, Prec.highest(ignoreHeldEnter)] : [],
    Prec.high(keymap.of([{ key: "Enter", run: (view) => showCard(view, selectedLink(view)) }])),
    keymap.of([
      { key: "ArrowLeft", run: selectCrossed(Direction.RTL) },
      { key: "ArrowRight", run: selectCrossed(Direction.LTR) },
      { mac: "Ctrl-b", run: selectCrossed(Direction.RTL) },
      { mac: "Ctrl-f", run: selectCrossed(Direction.LTR) },
    ]),
    selectedLinks.of(selectedLink),
  ];

  return { extension, hosts: hosts.store, groups: groups.store };
};
