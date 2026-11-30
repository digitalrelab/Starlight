import { Prec, StateEffect, StateField } from "@codemirror/state";
import { EditorView, keymap, type Tooltip } from "@codemirror/view";
import type { HostedLink, PlacedLink } from "./hosted-links.ts";
import { type ActivePopup, popupAbove, publishPopup } from "./popup.ts";

export const CHIP = "md-mention";

const SELECTED_CHIP = `.${CHIP}[data-selected] > *`;
const SELECTION_RING = 2;
const GAP = 6 + SELECTION_RING;

const selectedChip = (view: EditorView) => view.contentDOM.querySelector(SELECTED_CHIP);

interface Card {
  readonly link: PlacedLink;
  readonly tooltip: Tooltip;
}

export interface ActiveMention extends ActivePopup {
  readonly link: HostedLink;
  readonly remove: () => void;
}

export const createMentionCard = () => {
  const linkChanged = StateEffect.define<PlacedLink | null>();

  const field = StateField.define<Card | null>({
    create: () => null,
    update: (card, tr) => {
      const change = tr.effects.findLast((effect) => effect.is(linkChanged));
      const link = change ? change.value : card?.link;
      if (!link || tr.docChanged || !tr.state.facet(EditorView.editable)) return null;
      const { from, to } = tr.newSelection.main;
      if (from !== link.from || to !== link.to) return null;
      return card?.link.from === link.from
        ? card
        : { link, tooltip: popupAbove(link.from, GAP, selectedChip) };
    },
  });

  const dismiss = (view: EditorView) => {
    if (view.state.field(field) === null) return false;
    view.dispatch({ effects: linkChanged.of(null) });
    return true;
  };

  const { extension, store } = publishPopup(field, (view, { link }, host): ActiveMention => ({
    link,
    host,
    remove: () => {
      view.dispatch({ changes: { from: link.from, to: link.to }, userEvent: "delete" });
      view.focus();
    },
    dismiss: () => void dismiss(view),
  }));

  return {
    store,
    extension: [
      extension,
      Prec.highest(keymap.of([{ key: "Escape", stopPropagation: true, run: dismiss }])),
      EditorView.focusChangeEffect.of((state, focusing) =>
        focusing || state.field(field) === null ? null : linkChanged.of(null),
      ),
    ],
    open: (view: EditorView, link: PlacedLink) => {
      view.focus();
      view.dispatch({ selection: { anchor: link.from, head: link.to }, effects: linkChanged.of(link) });
    },
  };
};

export type MentionCard = ReturnType<typeof createMentionCard>;
