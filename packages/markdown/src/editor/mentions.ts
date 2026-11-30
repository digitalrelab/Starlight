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
import {
  createLinkHosts,
  type HostedLink,
  inlineLinkOf,
  type LinkHostRegistry,
  sameLink,
  selectedLinks,
} from "./hosted-links.ts";

const CHIP = "md-mention";

const escapeLabel = (label: string) => label.replace(/[\\[\]]/g, "\\$&");

export const insertLink = (
  state: EditorState,
  from: number,
  to: number,
  label: string,
  url: string,
): TransactionSpec => {
  const link = `[${escapeLabel(label)}](${url})`;
  const spaced = state.sliceDoc(to, to + 1) === " ";
  return {
    changes: { from, to, insert: spaced ? link : `${link} ` },
    selection: { anchor: from + link.length + 1 },
  };
};

interface Placed extends HostedLink {
  readonly from: number;
  readonly to: number;
}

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

const placedIn = (view: EditorView, recognizes: (url: string) => boolean) => {
  const { state } = view;
  const placed: Array<Placed> = [];
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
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
  return placed;
};

const covered = (selection: EditorSelection, { from, to }: Placed) =>
  selection.ranges.some((range) => range.from <= from && range.to >= to);

const decorationsOf = (
  selection: EditorSelection,
  placed: ReadonlyArray<Placed>,
  hosts: LinkHostRegistry,
) => {
  const builder = new RangeSetBuilder<Decoration>();
  for (const each of placed) {
    const widget = new Chip(each, covered(selection, each), hosts);
    builder.add(each.from, each.to, Decoration.replace({ widget }));
  }
  return builder.finish();
};

const plainPress = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey;

export const mentionChips = (recognizes: (url: string) => boolean) => {
  const hosts = createLinkHosts<HostedLink>();

  class Chips {
    placed: ReadonlyArray<Placed>;
    decorations: DecorationSet;

    constructor(readonly view: EditorView) {
      this.placed = placedIn(view, recognizes);
      this.decorations = decorationsOf(view.state.selection, this.placed, hosts);
      view.contentDOM.addEventListener("mousedown", this.press, true);
      view.contentDOM.addEventListener("click", this.click, true);
    }

    update(update: ViewUpdate) {
      const scan =
        update.docChanged ||
        update.viewportChanged ||
        syntaxTree(update.state) !== syntaxTree(update.startState);
      if (scan) this.placed = placedIn(update.view, recognizes);
      if (scan || update.selectionSet)
        this.decorations = decorationsOf(update.state.selection, this.placed, hosts);
    }

    destroy() {
      this.view.contentDOM.removeEventListener("mousedown", this.press, true);
      this.view.contentDOM.removeEventListener("click", this.click, true);
    }

    pressed(event: MouseEvent) {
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
    selectedLinks.of((view) => chipSpanning(view, view.state.selection.main)),
  ];

  return { extension, hosts: hosts.store };
};
