import { foldText } from "@starlight/contracts";
import type { SqlClient } from "effect/sql";
import { startsWith } from "./prefix.ts";

const TRIGRAM = 3;

const phrase = (words: string) => `"${words.trim().replaceAll('"', '""')}"`;

export const wordsOf = (name: string) => ` ${foldText(name).replace(/[-_. ]/g, " ")}`;

export const matchName = (sql: SqlClient.SqlClient, text: string) => {
  const words = wordsOf(text);
  return words.trim().length >= TRIGRAM
    ? {
        matching: sql`rowid IN (SELECT rowid FROM entry_words WHERE entry_words MATCH ${phrase(words)})`,
        order: sql`CASE instr(words, ${words}) WHEN 1 THEN 0 WHEN 0 THEN 2 ELSE 1 END, length(name), modified_at DESC`,
      }
    : { matching: startsWith(sql, sql.literal("words"), words), order: sql`words` };
};
