import { Prec, StateEffect, StateField } from "@codemirror/state";
import { EditorView, getTooltip, keymap, showTooltip, type Tooltip, tooltips } from "@codemirror/view";
import type { HostedLink } from "./hosted-links.ts";
import { publishField } from "./published.ts";

const GAP = 6;

export interface PlacedLink extends HostedLink {
  readonly from: number;
  readonly to: number;
}

interface Opened {
  readonly link: PlacedLink;
  readonly tooltip: Tooltip;
}

export interface OpenMention {
  readonly link: HostedLink;
  readonly host: () => HTMLElement | undefined;
  readonly remove: () => void;
  readonly dismiss: () => void;
}

const tooltipAt = (pos: number): Tooltip => ({
  pos,
  above: true,
  create: () => {
    const dom = document.createElement("div");
    dom.className = "md-mention-card";
    return { dom, offset: { x: 0, y: GAP } };
  },
});

export const createMentionCard = () => {
  const changed = StateEffect.define<PlacedLink | null>();

  const field = StateField.define<Opened | null>({
    create: () => null,
    update: (opened, tr) => {
      const change = tr.effects.findLast((effect) => effect.is(changed));
      const link = change ? change.value : opened?.link;
      if (!link) return null;
      const { from, to } = tr.newSelection.main;
      if (tr.docChanged || from !== link.from || to !== link.to) return null;
      return opened?.link.from === link.from ? opened : { link, tooltip: tooltipAt(link.from) };
    },
    provide: (self) => showTooltip.from(self, (opened) => opened?.tooltip ?? null),
  });

  const dismiss = (view: EditorView) => {
    if (view.state.field(field) === null) return false;
    view.dispatch({ effects: changed.of(null) });
    return true;
  };

  const { extension, store } = publishField(field, (view, { link, tooltip }): OpenMention => ({
    link,
    host: () => getTooltip(view, tooltip)?.dom,
    remove: () => {
      if (!view.state.facet(EditorView.editable)) return;
      view.dispatch({ changes: { from: link.from, to: link.to }, userEvent: "delete" });
      view.focus();
    },
    dismiss: () => void dismiss(view),
  }));

  return {
    store,
    extension: [
      field,
      tooltips({ parent: document.body }),
      Prec.highest(keymap.of([{ key: "Escape", stopPropagation: true, run: dismiss }])),
      EditorView.focusChangeEffect.of((state, focusing) =>
        focusing || state.field(field) === null ? null : changed.of(null),
      ),
      EditorView.editorAttributes.of({ "data-mention-cards": "" }),
      extension,
    ],
    open: (view: EditorView, link: PlacedLink) => {
      view.focus();
      view.dispatch({ selection: { anchor: link.from, head: link.to }, effects: changed.of(link) });
    },
  };
};

export type MentionCard = ReturnType<typeof createMentionCard>;
