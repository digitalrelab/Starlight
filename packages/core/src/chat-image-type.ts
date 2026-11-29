import type { ChatImageType } from "@starlight/contracts";

interface Signature {
  readonly type: ChatImageType;
  readonly marks: ReadonlyArray<readonly [offset: number, text: string]>;
}

const SIGNATURES: ReadonlyArray<Signature> = [
  { type: "image/png", marks: [[0, "\x89PNG\r\n\x1a\n"]] },
  { type: "image/jpeg", marks: [[0, "\xff\xd8\xff"]] },
  { type: "image/gif", marks: [[0, "GIF8"]] },
  {
    type: "image/webp",
    marks: [
      [0, "RIFF"],
      [8, "WEBP"],
    ],
  },
];

const hasMark = (content: Uint8Array, offset: number, text: string) =>
  String.fromCharCode(...content.subarray(offset, offset + text.length)) === text;

export const chatImageTypeOf = (content: Uint8Array) =>
  SIGNATURES.find(({ marks }) => marks.every(([offset, text]) => hasMark(content, offset, text)))?.type;
