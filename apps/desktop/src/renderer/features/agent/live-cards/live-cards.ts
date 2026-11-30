import type { LiveCard } from "@starlight/client";
import { createContext } from "react";

interface Value {
  readonly chatId: string;
  readonly cards: ReadonlyArray<LiveCard>;
  readonly onFix: (prompt: string) => void;
}

export const LiveCards = createContext<Value | null>(null);
