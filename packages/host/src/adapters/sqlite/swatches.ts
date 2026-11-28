import { isNeutral, LIGHTNESS_WEIGHT, NEUTRAL_CHROMA, oklabOf, shadeOf } from "@starlight/color";
import { type ColorQuery, type FileId, Palette } from "@starlight/contracts";
import { Array as Arr, Effect, Option, Schema } from "effect";
import type { SqlClient } from "effect/sql";
import { BATCH_SIZE } from "./batched.ts";

const SIMILAR_DISTANCE = 0.06;

const decodePalette = Schema.decodeUnknownOption(Schema.fromJsonString(Palette));

interface PaletteFact {
  readonly fileId: FileId;
  readonly value: string | null;
}

const swatchRowsOf = ({ fileId, value }: PaletteFact) =>
  (value === null ? [] : Option.getOrElse(decodePalette(value), (): Palette => [])).map(
    ({ color, share }) => ({
      file_id: fileId,
      color,
      share,
      family: shadeOf(color).family,
      ...oklabOf(color),
    }),
  );

export const insertSwatches = (sql: SqlClient.SqlClient, palettes: ReadonlyArray<PaletteFact>) =>
  Effect.forEach(
    Arr.chunksOf(palettes.flatMap(swatchRowsOf), BATCH_SIZE),
    (rows) => sql`INSERT INTO swatches ${sql.insert(rows)}`,
    { discard: true },
  );

export const replaceSwatches = (sql: SqlClient.SqlClient, palettes: Arr.NonEmptyReadonlyArray<PaletteFact>) =>
  Effect.andThen(
    sql`DELETE FROM swatches WHERE file_id IN ${sql.in(palettes.map(({ fileId }) => fileId))}`,
    insertSwatches(sql, palettes),
  );

const matchOf = (sql: SqlClient.SqlClient, query: ColorQuery) => {
  if (query._tag === "Family") return { matching: sql`family = ${query.family}`, relevance: sql`1 - share` };
  const color = oklabOf(query.color);
  const span = SIMILAR_DISTANCE / LIGHTNESS_WEIGHT;
  const distance = sql`
    (l - ${color.l}) * (l - ${color.l}) * ${LIGHTNESS_WEIGHT ** 2}
    + (a - ${color.a}) * (a - ${color.a})
    + (b - ${color.b}) * (b - ${color.b})
  `;
  return {
    matching: sql`
      l BETWEEN ${color.l - span} AND ${color.l + span}
      AND a * a + b * b ${sql.literal(isNeutral(color) ? "<" : ">=")} ${NEUTRAL_CHROMA ** 2}
      AND ${distance} <= ${SIMILAR_DISTANCE ** 2}
    `,
    relevance: sql`${distance} / ${SIMILAR_DISTANCE ** 2} + 1 - share`,
  };
};

export const withColor = (sql: SqlClient.SqlClient, query: ColorQuery) =>
  sql`file_id IN (SELECT file_id FROM swatches WHERE ${matchOf(sql, query).matching})`;

export const rankedByColor = (sql: SqlClient.SqlClient, query: ColorQuery) => {
  const { matching, relevance } = matchOf(sql, query);
  return sql`SELECT file_id, min(${relevance}) AS relevance FROM swatches WHERE ${matching} GROUP BY file_id`;
};
