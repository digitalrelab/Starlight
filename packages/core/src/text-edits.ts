import { Data, Effect } from "effect";

export interface TextEdit {
  readonly find: string;
  readonly replace: string;
}

export class TextEditFailed extends Data.TaggedError("TextEditFailed")<{ readonly message: string }> {}

export const applyEdits = Effect.fnUntraced(function* (text: string, edits: ReadonlyArray<TextEdit>) {
  let edited = text;
  for (const [index, { find, replace }] of edits.entries()) {
    const pieces = edited.split(find);
    if (pieces.length !== 2) {
      const problem =
        pieces.length === 1
          ? "wasn't found"
          : `appears ${pieces.length - 1} times, so include more around it`;
      return yield* new TextEditFailed({
        message: `Nothing changed. The text to find in edit ${index + 1} ${problem}.`,
      });
    }
    edited = pieces.join(replace);
  }
  return edited;
});
