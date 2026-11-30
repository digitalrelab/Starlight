import { Prec, StateEffect, StateField } from "@codemirror/state";
import {
  type Command,
  EditorView,
  getTooltip,
  keymap,
  runScopeHandlers,
  type Tooltip,
} from "@codemirror/view";
import { type HostedLink, linkFollowers, type PlacedLink } from "./hosted-links.ts";
import { type ActivePopup, type FindAnchor, isInPopup, popupAbove, publishPopup } from "./popup.ts";

const SELECTION_RING = 2;
const GAP = 6 + SELECTION_RING;
const CARD_SCOPE = "mention-card";
const SHARED_SCOPE = `editor ${CARD_SCOPE}`;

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

  const close: Command = (view) => {
    if (!dismiss(view)) return false;
    view.focus();
    return true;
  };

  const open: Command = (view) => {
    const card = view.state.field(field);
    const [follow] = view.state.facet(linkFollowers);
    if (!card || !follow) return false;
    view.focus();
    follow(card.link.url);
    return true;
  };

  const remove: Command = (view) => {
    const card = view.state.field(field);
    if (!card) return false;
    const { from, to } = card.link;
    view.dispatch({ changes: { from, to }, userEvent: "delete" });
    view.focus();
    return true;
  };

  const moveFocus =
    (step: 1 | -1): Command =>
    (view) => {
      const card = view.state.field(field);
      const popup = card && getTooltip(view, card.tooltip);
      if (!popup) return false;
      const stops = [view.contentDOM, ...popup.dom.querySelectorAll("button")];
      const current = stops.findIndex((stop) => stop === document.activeElement);
      const next = stops.at((current + step) % stops.length);
      if (next === view.contentDOM) view.focus();
      else next?.focus();
      return true;
    };

  const tooltipFor = ({ from }: PlacedLink, findChip: FindAnchor): Tooltip => {
    const popup = popupAbove(from, GAP, findChip);
    return {
      ...popup,
      create: (view) => {
        const created = popup.create(view);
        const { dom } = created;
        dom.addEventListener("keydown", (event) => {
          if (runScopeHandlers(view, event, CARD_SCOPE)) event.preventDefault();
          if (!event.metaKey && !event.ctrlKey) event.stopPropagation();
        });
        dom.addEventListener("focusout", () =>
          queueMicrotask(() => {
            const { activeElement } = document;
            if (activeElement !== view.contentDOM && !dom.contains(activeElement)) dismiss(view);
          }),
        );
        return created;
      },
    };
  };

  const { extension, store } = publishPopup(field, (view, { link }, host): ActiveMention => ({
    link,
    host,
    open: () => void open(view),
    editText: () => {
      view.dispatch({ selection: { anchor: link.from + 1 }, scrollIntoView: true });
      view.focus();
    },
    remove: () => void remove(view),
    dismiss: () => void dismiss(view),
  }));

  return {
    store,
    extension: [
      extension,
      Prec.highest(
        keymap.of([
          { key: "Enter", run: open },
          { key: "Tab", scope: SHARED_SCOPE, run: moveFocus(1), shift: moveFocus(-1) },
          { key: "Backspace", scope: CARD_SCOPE, run: remove },
          { key: "Delete", scope: CARD_SCOPE, run: remove },
          { key: "Escape", scope: SHARED_SCOPE, stopPropagation: true, run: close },
        ]),
      ),
      EditorView.focusChangeEffect.of((state, focusing) =>
        focusing || state.field(field) === null || isInPopup(document.activeElement)
          ? null
          : cardChanged.of(null),
      ),
    ],
    show: (view: EditorView, link: PlacedLink, findChip: FindAnchor) => {
      const tooltip = tooltipFor(link, findChip);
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
