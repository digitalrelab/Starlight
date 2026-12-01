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
import { type ActivePopup, type FindAnchor, popupAbove, publishPopup } from "./popup.ts";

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

  const focusStops = (view: EditorView): ReadonlyArray<HTMLElement> => {
    const card = view.state.field(field);
    const popup = card && getTooltip(view, card.tooltip);
    return popup ? [view.contentDOM, ...popup.dom.querySelectorAll("button")] : [];
  };

  const focusedStop = (stops: ReadonlyArray<HTMLElement>) =>
    stops.findIndex((stop) => stop === document.activeElement);

  const moveFocus =
    (step: 1 | -1): Command =>
    (view) => {
      const stops = focusStops(view);
      const next = stops.at((focusedStop(stops) + step) % stops.length);
      if (!next) return false;
      if (next === view.contentDOM) view.focus();
      else next.focus();
      return true;
    };

  const dismissIfUnfocused = (view: EditorView) =>
    void setTimeout(() => {
      if (focusedStop(focusStops(view)) === -1) dismiss(view);
    });

  const tooltipFor = ({ from }: PlacedLink, findChip: FindAnchor): Tooltip => {
    const popup = popupAbove(from, GAP, findChip);
    return {
      ...popup,
      create: (view) => {
        const created = popup.create(view);
        created.dom.addEventListener("keydown", (event) => {
          if (runScopeHandlers(view, event, CARD_SCOPE)) event.preventDefault();
          if (!event.metaKey && !event.ctrlKey) event.stopPropagation();
        });
        created.dom.addEventListener("focusout", () => dismissIfUnfocused(view));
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
      EditorView.domEventObservers({ blur: (_event, view) => dismissIfUnfocused(view) }),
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
