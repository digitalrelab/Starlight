import { PdfText, PdfUnreadable } from "@starlight/core";
import { Effect, Layer } from "effect";
import { extractText } from "unpdf";

export const PdfTextLive = Layer.succeed(PdfText)({
  pages: (content) =>
    Effect.tryPromise({
      try: () => extractText(content, { mergePages: false }),
      catch: () => new PdfUnreadable(),
    }).pipe(Effect.map(({ text }) => text)),
});
