import { isNeutral, LIGHTNESS_WEIGHT, NEUTRAL_CHROMA, oklabOf, shadeOf } from "@starlight/color";
import { type ColorQuery, type FileId, Palette } from "@starlight/contracts";
import { type Array as Arr, Effect, Option, Schema } from "effect";
import type { SqlClient, Statement } from "effect/sql";
import { insertRows } from "./batched.ts";
import type { Use } from "./scope.ts";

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
  insertRows(sql, "swatches", palettes.flatMap(swatchRowsOf));

export const replaceSwatches = (sql: SqlClient.SqlClient, palettes: ReadonlyArray<PaletteFact>) =>
  Effect.andThen(
    sql`DELETE FROM swatches WHERE file_id IN ${sql.in(palettes.map(({ fileId }) => fileId))}`,
    insertSwatches(sql, palettes),
  );

const matchColor = (sql: SqlClient.SqlClient, query: ColorQuery) => {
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
    relevance: sql`(${distance}) / ${SIMILAR_DISTANCE ** 2} + 1 - share`,
  };
};

export const withColor = (sql: SqlClient.SqlClient, query: ColorQuery, use: Use) => {
  const { matching } = matchColor(sql, query);
  return use === "find"
    ? sql`file_id IN (SELECT file_id FROM swatches WHERE ${matching})`
    : sql`EXISTS (
        SELECT 1 FROM swatches INDEXED BY swatches_by_file
        WHERE swatches.file_id = entries.file_id AND ${matching}
      )`;
};

export const joinColors = (
  sql: SqlClient.SqlClient,
  colors: Arr.NonEmptyReadonlyArray<ColorQuery>,
  among: Statement.Fragment | null,
) => {
  const scores = colors.map((color) => {
    const { matching, relevance } = matchColor(sql, color);
    const swatches = among
      ? sql`
          swatches INDEXED BY swatches_by_file
          WHERE file_id IN (SELECT file_id FROM entries WHERE ${among}) AND ${matching}
        `
      : sql`swatches WHERE ${matching}`;
    return sql`SELECT file_id, ${relevance} AS relevance FROM ${swatches}`;
  });
  return sql`
    JOIN (
      SELECT file_id, min(relevance) AS relevance
      FROM (${sql.join(" UNION ALL ", false)(scores)}) GROUP BY file_id
    ) AS colored USING (file_id)
  `;
};
