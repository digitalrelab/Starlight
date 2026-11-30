import { Prec, StateEffect, StateField } from "@codemirror/state";
import { EditorView, keymap, type Tooltip } from "@codemirror/view";
import type { HostedLink, PlacedLink } from "./hosted-links.ts";
import { popupAt, type PopupHost, publishPopup } from "./popup.ts";

const GAP = 6;

interface Card {
  readonly link: PlacedLink;
  readonly tooltip: Tooltip;
}

export interface ActiveMention {
  readonly link: HostedLink;
  readonly host: PopupHost;
  readonly remove: () => void;
  readonly dismiss: () => void;
}

export const createMentionCard = () => {
  const linkChanged = StateEffect.define<PlacedLink | null>();

  const field = StateField.define<Card | null>({
    create: () => null,
    update: (card, tr) => {
      const change = tr.effects.findLast((effect) => effect.is(linkChanged));
      const link = change ? change.value : card?.link;
      if (!link) return null;
      const { from, to } = tr.newSelection.main;
      if (tr.docChanged || from !== link.from || to !== link.to) return null;
      return card?.link.from === link.from
        ? card
        : { link, tooltip: popupAt(link.from, { above: true, gap: GAP }) };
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
      if (!view.state.facet(EditorView.editable)) return;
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
      EditorView.editorAttributes.of({ "data-mention-cards": "" }),
    ],
    open: (view: EditorView, link: PlacedLink) => {
      view.focus();
      view.dispatch({ selection: { anchor: link.from, head: link.to }, effects: linkChanged.of(link) });
    },
  };
};

export type MentionCard = ReturnType<typeof createMentionCard>;
