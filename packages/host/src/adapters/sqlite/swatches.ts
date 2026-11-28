import { isNeutral, LIGHTNESS_WEIGHT, NEUTRAL_CHROMA, oklabOf, shadeOf } from "@starlight/color";
import { type ColorQuery, type FileId, Palette } from "@starlight/contracts";
import { Option, Schema } from "effect";
import type { SqlClient } from "effect/sql";

const SIMILAR_DISTANCE = 0.06;

const decodePalette = Schema.decodeUnknownOption(Schema.fromJsonString(Palette));

export const swatchRowsOf = (fileId: FileId, palette: string | null) =>
  Option.getOrElse(palette === null ? Option.none() : decodePalette(palette), (): Palette => []).map(
    ({ color, share }) => ({
      file_id: fileId,
      color,
      share,
      family: shadeOf(color).family,
      ...oklabOf(color),
    }),
  );

export const colorMatches = (sql: SqlClient.SqlClient, query: ColorQuery) => {
  if (query._tag === "Family") {
    return sql`
      SELECT file_id, min(1 - share) AS relevance FROM swatches
      WHERE family = ${query.family}
      GROUP BY file_id
    `;
  }
  const color = oklabOf(query.color);
  const span = SIMILAR_DISTANCE / LIGHTNESS_WEIGHT;
  const distance = sql`
    (l - ${color.l}) * (l - ${color.l}) * ${LIGHTNESS_WEIGHT ** 2}
    + (a - ${color.a}) * (a - ${color.a})
    + (b - ${color.b}) * (b - ${color.b})
  `;
  return sql`
    SELECT file_id, min(${distance} / ${SIMILAR_DISTANCE ** 2} + 1 - share) AS relevance FROM swatches
    WHERE l BETWEEN ${color.l - span} AND ${color.l + span}
      AND a * a + b * b ${sql.literal(isNeutral(color) ? "<" : ">=")} ${NEUTRAL_CHROMA ** 2}
      AND ${distance} <= ${SIMILAR_DISTANCE ** 2}
    GROUP BY file_id
  `;
};
