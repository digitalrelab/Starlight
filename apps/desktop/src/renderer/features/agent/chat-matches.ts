import { type ChatMessage, type Draft, entryTargetOf, type MessagePart } from "@starlight/client";
import { findPattern } from "@starlight/editor/find";
import { visibleText } from "@starlight/markdown";

const SLICE_MS = 6;

type Message = Pick<ChatMessage, "id" | "parts" | "role"> | Draft;

const isMediaEmbed = (url: string) => entryTargetOf(url) !== undefined;

interface Row {
  readonly id: string;
  readonly index: number;
  readonly start: number;
  readonly count: number;
}

export interface ChatMatch {
  readonly id: string;
  readonly index: number;
  readonly occurrence: number;
}

interface Results {
  readonly query: string;
  readonly saved: ReadonlyArray<Row>;
  readonly live: ReadonlyArray<Row>;
  readonly total: number;
}

export interface Matches extends Results {
  readonly current: number;
  readonly active: ChatMatch | undefined;
}

const select = (results: Results, position: number): Matches => {
  const before = ({ start }: Row) => start <= position;
  const row = results.live.findLast(before) ?? results.saved.findLast(before);
  const active = row && { id: row.id, index: row.index, occurrence: position - row.start };
  return { ...results, current: position + 1, active };
};

export const stepMatch = (matches: Matches, direction: 1 | -1) => {
  const { current, total } = matches;
  return total ? select(matches, (current - 1 + direction + total) % total) : matches;
};

const retainMatch = (next: Results, previous: Matches | undefined): Matches => {
  if (!previous?.active || previous.query !== next.query) return select(next, next.total - 1);
  const { active, current } = previous;
  if (previous.saved === next.saved && current <= (next.live[0]?.start ?? next.total))
    return { ...next, current, active };
  const same = ({ id }: Row) => id === active.id;
  const row = next.live.find(same) ?? next.saved.find(same);
  if (!row) return select(next, next.total - 1);
  const occurrence = Math.min(active.occurrence, row.count - 1);
  const retained = row.index === active.index && occurrence === active.occurrence;
  return {
    ...next,
    current: row.start + occurrence + 1,
    active: retained ? active : { id: row.id, index: row.index, occurrence },
  };
};

export const createChatSearch = () => {
  const cache = new WeakMap<MessagePart, { text: string; query: string; count: number }>();
  const histories = new WeakMap<
    ReadonlyArray<Message>,
    { query: string; rows: Array<Row>; total: number; index: number }
  >();

  return (
    query: string,
    messages: ReadonlyArray<Message>,
    live: ReadonlyArray<Message>,
    publish: (update: (previous: Matches | undefined) => Matches) => void,
  ) => {
    if (!query) return;
    const pattern = findPattern(query);
    const cached = histories.get(messages);
    const history = cached?.query === query ? cached : { query, rows: [], total: 0, index: 0 };
    histories.set(messages, history);
    let timer: ReturnType<typeof setTimeout>;

    const countIn = (part: MessagePart, embeds: boolean) => {
      if (part._tag !== "Text") return 0;
      const entry = cache.get(part);
      if (entry?.query === query) return entry.count;
      const text = entry?.text ?? visibleText(part.text, embeds ? isMediaEmbed : undefined);
      let count = 0;
      while (pattern.test(text)) count++;
      cache.set(part, { text, query, count });
      return count;
    };

    const append = (rows: Array<Row>, message: Message, index: number, start: number) => {
      const embeds = !("role" in message) || message.role === "assistant";
      const count = message.parts.reduce((sum, part) => sum + countIn(part, embeds), 0);
      if (count) rows.push({ id: message.id, index, start, count });
      return start + count;
    };

    const scan = () => {
      const until = performance.now() + SLICE_MS;
      while (history.index < messages.length) {
        const index = history.index++;
        const message = messages[index];
        if (message) history.total = append(history.rows, message, index, history.total);
        if (history.index < messages.length && performance.now() >= until) {
          timer = setTimeout(scan, 0);
          return;
        }
      }
      const rows: Array<Row> = [];
      const total = live.reduce(
        (start, message, offset) => append(rows, message, messages.length + offset, start),
        history.total,
      );
      const results = { query, saved: history.rows, live: rows, total };
      publish((previous) => retainMatch(results, previous));
    };
    timer = setTimeout(scan, 0);
    return () => clearTimeout(timer);
  };
};
