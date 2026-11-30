import { Prec, StateEffect, StateField } from "@codemirror/state";
import { EditorView, keymap, type Tooltip } from "@codemirror/view";
import { type HostedLink, linkFollowers, type PlacedLink } from "./hosted-links.ts";
import { type ActivePopup, type FindAnchor, popupAbove, publishPopup } from "./popup.ts";

const SELECTION_RING = 2;
const GAP = 6 + SELECTION_RING;

interface Card {
  readonly link: PlacedLink;
  readonly tooltip: Tooltip;
}

export interface ActiveMention extends ActivePopup {
  readonly link: HostedLink;
  readonly open: () => void;
  readonly editText: () => void;
  readonly remove: () => void;
}

export const createMentionCard = () => {
  const cardChanged = StateEffect.define<Card | null>();

  const field = StateField.define<Card | null>({
    create: () => null,
    update: (card, tr) => {
      const change = tr.effects.findLast((effect) => effect.is(cardChanged));
      const next = change ? change.value : card;
      if (!next || tr.docChanged || !tr.state.facet(EditorView.editable)) return null;
      const { from, to } = tr.newSelection.main;
      if (from !== next.link.from || to !== next.link.to) return null;
      return card?.link.from === next.link.from ? card : next;
    },
  });

  const dismiss = (view: EditorView) => {
    if (view.state.field(field) === null) return false;
    view.dispatch({ effects: cardChanged.of(null) });
    return true;
  };

  const open = (view: EditorView) => {
    const card = view.state.field(field);
    const [follow] = view.state.facet(linkFollowers);
    if (!card || !follow) return false;
    view.contentDOM.blur();
    follow(card.link.url);
    return true;
  };

  const { extension, store } = publishPopup(field, (view, { link }, host): ActiveMention => ({
    link,
    host,
    open: () => void open(view),
    editText: () => {
      view.dispatch({ selection: { anchor: link.from + 1 }, scrollIntoView: true });
      view.focus();
    },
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
      Prec.highest([
        EditorView.domEventHandlers({
          keydown: ({ key, repeat }, { state }) => key === "Enter" && repeat && state.field(field) !== null,
        }),
        keymap.of([
          { key: "Enter", run: open },
          { key: "Escape", stopPropagation: true, run: dismiss },
        ]),
      ]),
      EditorView.focusChangeEffect.of((state, focusing) =>
        focusing || state.field(field) === null ? null : cardChanged.of(null),
      ),
    ],
    show: (view: EditorView, link: PlacedLink, findChip: FindAnchor) => {
      const tooltip = popupAbove(link.from, GAP, findChip);
      view.focus();
      view.dispatch({
        selection: { anchor: link.from, head: link.to },
        effects: cardChanged.of({ link, tooltip }),
        scrollIntoView: true,
      });
    },
  };
};

export type MentionCard = ReturnType<typeof createMentionCard>;
