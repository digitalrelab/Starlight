import { syntaxTree } from "@codemirror/language";
import {
  type EditorSelection,
  type EditorState,
  RangeSetBuilder,
  type TransactionSpec,
} from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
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
        if (recognizes(link.url)) placed.push({ ...link, from: node.from, to: node.to });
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

export const chipPosition = (view: EditorView, { target }: MouseEvent) => {
  const chip = target instanceof Element && target.closest(`.${CHIP}`);
  return chip ? view.posAtDOM(chip) : undefined;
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
      if (!plainPress(event) || !this.view.state.facet(EditorView.editable)) return undefined;
      const from = chipPosition(this.view, event);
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

  return { extension: plugin, hosts: hosts.store };
};
