import { COLOR_FAMILIES, familyNamed, HEX_COLOR, shadeNamed, shadeOf } from "@starlight/color";
import { Schema } from "effect";

export const ColorQuery = Schema.Union([
  Schema.TaggedStruct("Similar", { color: Schema.String.check(Schema.isPattern(HEX_COLOR)) }),
  Schema.TaggedStruct("Family", { family: Schema.Literals(COLOR_FAMILIES) }),
]);
export type ColorQuery = typeof ColorQuery.Type;

export interface NamedColor {
  readonly name: string;
  readonly query: ColorQuery;
}

export const colorNamed = (text: string): NamedColor | null => {
  const family = familyNamed(text);
  if (family) return { name: family, query: { _tag: "Family", family } };
  if (HEX_COLOR.test(text)) return { name: shadeOf(text).name, query: { _tag: "Similar", color: text } };
  const shade = shadeNamed(text);
  return shade ? { name: shade.name, query: { _tag: "Similar", color: shade.hex } } : null;
};
