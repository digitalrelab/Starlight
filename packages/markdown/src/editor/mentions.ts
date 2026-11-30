import { syntaxTree } from "@codemirror/language";
import {
  EditorSelection,
  type EditorState,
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
import { groupLinks, type LinkGroup, markdownLink, ungrouped } from "@starlight/markdown-syntax";
import {
  createHosts,
  createLinkHosts,
  type HostedLink,
  inlineLinkOf,
  type LinkHostRegistry,
  sameLink,
  selectedLinks,
} from "./hosted-links.ts";

const CHIP = "md-mention";
const GROUP = "md-mention-group";

export interface MentionGroup {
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

interface PlacedLink extends HostedLink {
  readonly from: number;
  readonly to: number;
}

type Placed = LinkGroup<PlacedLink>;

const soleLink = ({ links }: Placed) => (links.length === 1 ? links[0] : undefined);

class Chip extends WidgetType {
  constructor(
    readonly link: HostedLink,
    readonly selected: boolean,
    readonly hosts: LinkHostRegistry,
  ) {
    super();
  }

  override eq(other: Chip) {
    return sameLink(other.link, this.link) && other.selected === this.selected;
  }

  toDOM() {
    const element = document.createElement("span");
    element.className = CHIP;
    element.toggleAttribute("data-selected", this.selected);
    this.hosts.mount(element, this.link);
    return element;
  }

  override updateDOM(element: HTMLElement, _view: EditorView, from: this) {
    if (!sameLink(from.link, this.link)) return false;
    element.toggleAttribute("data-selected", this.selected);
    return true;
  }

  override destroy(element: HTMLElement) {
    this.hosts.unmount(element);
  }
}

interface GroupActions {
  readonly mount: (view: EditorView, element: HTMLElement, links: ReadonlyArray<HostedLink>) => void;
  readonly update: (view: EditorView, element: HTMLElement, links: ReadonlyArray<HostedLink>) => void;
  readonly unmount: (element: HTMLElement) => void;
}

const sameLinks = (a: ReadonlyArray<HostedLink>, b: ReadonlyArray<HostedLink>) =>
  a.length === b.length &&
  a.every((link, index) => {
    const other = b[index];
    return other !== undefined && sameLink(link, other);
  });

class GroupChip extends WidgetType {
  constructor(
    readonly links: ReadonlyArray<HostedLink>,
    readonly selected: boolean,
    readonly actions: GroupActions,
  ) {
    super();
  }

  override eq(other: GroupChip) {
    return sameLinks(other.links, this.links) && other.selected === this.selected;
  }

  toDOM(view: EditorView) {
    const element = document.createElement("span");
    element.className = `${CHIP} ${GROUP}`;
    element.toggleAttribute("data-selected", this.selected);
    this.actions.mount(view, element, this.links);
    return element;
  }

  override updateDOM(element: HTMLElement, view: EditorView, from: this) {
    element.toggleAttribute("data-selected", this.selected);
    if (!sameLinks(from.links, this.links)) this.actions.update(view, element, this.links);
    return true;
  }

  override destroy(element: HTMLElement) {
    this.actions.unmount(element);
  }
}

const placedIn = (
  view: EditorView,
  recognizes: (url: string) => boolean,
  grouped: boolean,
): ReadonlyArray<Placed> => {
  const { state } = view;
  const placed: Array<PlacedLink> = [];
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from: grouped ? state.doc.lineAt(from).from : from,
      to: grouped ? state.doc.lineAt(to).to : to,
      enter: ({ name, node }) => {
        if (name !== "Link") return;
        const link = inlineLinkOf(state, node);
        if (!link || node.from < (placed.at(-1)?.to ?? 0)) return false;
        const fitsLine = node.to <= state.doc.lineAt(node.from).to;
        if (fitsLine && recognizes(link.url)) placed.push({ ...link, from: node.from, to: node.to });
        return false;
      },
    });
  }
  return grouped ? groupLinks(placed, (from, to) => state.sliceDoc(from, to)) : placed.map(ungrouped);
};

const covered = (selection: EditorSelection, { from, to }: Placed) =>
  selection.ranges.some((range) => range.from <= from && range.to >= to);

const decorationsOf = (
  selection: EditorSelection,
  placed: ReadonlyArray<Placed>,
  hosts: LinkHostRegistry,
  groupActions: GroupActions,
) => {
  const builder = new RangeSetBuilder<Decoration>();
  for (const each of placed) {
    const link = soleLink(each);
    const selected = covered(selection, each);
    const widget = link ? new Chip(link, selected, hosts) : new GroupChip(each.links, selected, groupActions);
    builder.add(each.from, each.to, Decoration.replace({ widget }));
  }
  return builder.finish();
};

const plainPress = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey;

export const mentionChips = (recognizes: (url: string) => boolean, grouped = false) => {
  const hosts = createLinkHosts<HostedLink>();
  const groups = createHosts<MentionGroup>();

  const groupOf = (
    view: EditorView,
    element: HTMLElement,
    links: ReadonlyArray<HostedLink>,
  ): MentionGroup => ({
    links,
    remove: (index) => {
      const from = view.posAtDOM(element);
      const placed = view.plugin(plugin)?.placed.find((each) => each.from === from)?.links;
      const link = placed?.[index];
      if (!link) return;
      const next = placed?.[index + 1];
      const previous = placed?.[index - 1];
      const changes = next
        ? { from: link.from, to: next.from }
        : { from: previous?.to ?? link.from, to: link.to };
      view.dispatch({ changes, userEvent: "delete" });
      if (!element.isConnected) view.focus();
    },
  });

  const groupActions: GroupActions = {
    mount: (view, element, links) => groups.mount(element, groupOf(view, element, links)),
    update: (view, element, links) => groups.update(element, groupOf(view, element, links)),
    unmount: groups.unmount,
  };

  class Chips {
    placed: ReadonlyArray<Placed>;
    decorations: DecorationSet;

    constructor(readonly view: EditorView) {
      this.placed = placedIn(view, recognizes, grouped);
      this.decorations = decorationsOf(view.state.selection, this.placed, hosts, groupActions);
      view.contentDOM.addEventListener("mousedown", this.press, true);
      view.contentDOM.addEventListener("click", this.click, true);
    }

    update(update: ViewUpdate) {
      const scan =
        update.docChanged ||
        update.viewportChanged ||
        syntaxTree(update.state) !== syntaxTree(update.startState);
      if (scan) this.placed = placedIn(update.view, recognizes, grouped);
      if (scan || update.selectionSet)
        this.decorations = decorationsOf(update.state.selection, this.placed, hosts, groupActions);
    }

    destroy() {
      this.view.contentDOM.removeEventListener("mousedown", this.press, true);
      this.view.contentDOM.removeEventListener("click", this.click, true);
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
      if (this.pressed(event)) event.preventDefault();
    };
  }

  const plugin = ViewPlugin.fromClass(Chips, {
    decorations: (chips) => chips.decorations,
    provide: (self) =>
      EditorView.atomicRanges.of((view) => view.plugin(self)?.decorations ?? Decoration.none),
  });

  const chipSpanning = (view: EditorView, { from, to }: SelectionRange) =>
    view.plugin(plugin)?.placed.find((each) => each.from === from && each.to === to);

  const selectCrossed =
    (forwardIn: Direction): Command =>
    (view) => {
      const { main } = view.state.selection;
      if (!main.empty) return false;
      const forward = view.textDirectionAt(main.head) === forwardIn;
      const crossed = EditorSelection.range(main.head, view.moveByChar(main, forward).head);
      if (!chipSpanning(view, crossed)) return false;
      view.dispatch({ selection: crossed, scrollIntoView: true, userEvent: "select" });
      return true;
    };

  const extension = [
    plugin,
    hosts.extension,
    keymap.of([
      { key: "ArrowLeft", run: selectCrossed(Direction.RTL) },
      { key: "ArrowRight", run: selectCrossed(Direction.LTR) },
      { mac: "Ctrl-b", run: selectCrossed(Direction.RTL) },
      { mac: "Ctrl-f", run: selectCrossed(Direction.LTR) },
    ]),
    selectedLinks.of((view) => {
      const placed = chipSpanning(view, view.state.selection.main);
      return placed && soleLink(placed);
    }),
  ];

  return { extension, hosts: hosts.store, groups: groups.store };
};
