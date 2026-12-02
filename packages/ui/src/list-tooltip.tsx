import { Tooltip as BaseTooltip } from "@base-ui/react";
import { createStore, type Store, useStore } from "@starlight/store";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { hasCutOffText } from "./cut-off-text.ts";
import { TooltipPopup } from "./tooltip.tsx";
import { type PausedItem, TOOLTIP_ATTRIBUTE, trackPauses } from "./track-pauses.ts";

const CARD_ATTRIBUTE = "data-tooltip-card";

type Card = Store<ReactNode>;

type Content = string | Card;

const Cards = createContext<Map<string, Card> | null>(null);

export const useListTooltipCard = (content: ReactNode) => {
  const cards = use(Cards);
  const id = useId();
  const [card] = useState(() => createStore<ReactNode>(null));
  useLayoutEffect(() => card.set(content));
  useLayoutEffect(() => {
    if (!cards) return;
    cards.set(id, card);
    return () => void cards.delete(id);
  }, [cards, id, card]);
  return cards ? { [TOOLTIP_ATTRIBUTE]: "", [CARD_ATTRIBUTE]: id } : {};
};

const CardContent = ({ card }: { readonly card: Card }) => useStore(card);

const labelOf = (element: Element, onlyWhenCutOff: boolean) => {
  const label = element.getAttribute(TOOLTIP_ATTRIBUTE);
  return label && (!onlyWhenCutOff || hasCutOffText(element)) ? label : null;
};

interface Props
  extends Omit<ComponentProps<"div">, "ref">, Pick<ComponentProps<typeof TooltipPopup>, "side"> {
  readonly onlyWhenCutOff?: boolean;
}

export const ListTooltip = ({ onlyWhenCutOff = false, side, ...props }: Props) => {
  const list = useRef<HTMLDivElement>(null);
  const [cards] = useState(() => new Map<string, Card>());
  const [shown, setShown] = useState<PausedItem<Content> | null>(null);
  const open = shown !== null;
  const content = shown?.content;

  const contentOf = useEffectEvent((element: Element): Content | null => {
    const id = element.getAttribute(CARD_ATTRIBUTE);
    return (id && cards.get(id)) || labelOf(element, onlyWhenCutOff);
  });
  useEffect(
    () => (list.current ? trackPauses(list.current, (element) => contentOf(element), setShown) : undefined),
    [],
  );

  return (
    <>
      <Cards value={cards}>
        <div ref={list} {...props} />
      </Cards>
      <BaseTooltip.Root
        open={open}
        disableHoverablePopup
        onOpenChange={(_, details) => {
          details.cancel();
          details.allowPropagation();
        }}
      >
        <TooltipPopup
          open={open}
          anchor={shown?.element}
          side={side}
          look={typeof content === "object" ? "card" : "label"}
          instant={shown?.instant}
        >
          {typeof content === "object" ? <CardContent card={content} /> : content}
        </TooltipPopup>
      </BaseTooltip.Root>
    </>
  );
};
