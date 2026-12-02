import { Schema } from "effect";

export const AvatarColor = Schema.Literals([
  "red",
  "orange",
  "amber",
  "green",
  "teal",
  "cyan",
  "blue",
  "indigo",
  "purple",
  "pink",
]);
export type AvatarColor = typeof AvatarColor.Type;

const SINGLE_EMOJI = /^\p{RGI_Emoji}$/v;

const ICON_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const AvatarSymbol = Schema.TaggedUnion({
  Emoji: {
    emoji: Schema.String.check(
      Schema.makeFilter((emoji) => SINGLE_EMOJI.test(emoji) || "Must be a single emoji"),
    ),
  },
  Icon: { name: Schema.String.check(Schema.isPattern(ICON_NAME)) },
});
export type AvatarSymbol = typeof AvatarSymbol.Type;
