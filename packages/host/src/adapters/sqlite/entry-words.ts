import { foldText } from "@starlight/contracts";
import type { SqlClient } from "effect/sql";

const TRIGRAM = 3;

const phrase = (words: string) => `"${words.trim().replaceAll('"', '""')}"`;

const successor = (text: string) =>
  text.slice(0, -1) + String.fromCharCode(text.charCodeAt(text.length - 1) + 1);

export const wordsOf = (name: string) => ` ${foldText(name).replace(/[-_. ]/g, " ")}`;

export const matchName = (sql: SqlClient.SqlClient, text: string) => {
  const words = wordsOf(text);
  return words.trim().length >= TRIGRAM
    ? {
        matching: sql`rowid IN (SELECT rowid FROM entry_words WHERE entry_words MATCH ${phrase(words)})`,
        order: sql`CASE instr(words, ${words}) WHEN 1 THEN 0 WHEN 0 THEN 2 ELSE 1 END, length(name), modified_at DESC`,
      }
    : { matching: sql`words >= ${words} AND words < ${successor(words)}`, order: sql`words` };
};
