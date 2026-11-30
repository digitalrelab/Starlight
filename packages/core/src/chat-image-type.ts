import type { ChatImageType } from "@starlight/contracts";

const HEADER_LENGTH = 12;

const SIGNATURES: ReadonlyArray<readonly [ChatImageType, RegExp]> = [
  ["image/png", /^\x89PNG/],
  ["image/jpeg", /^\xff\xd8\xff/],
  ["image/gif", /^GIF8/],
  ["image/webp", /^RIFF.{4}WEBP/s],
];

export const chatImageTypeOf = (content: Uint8Array) => {
  const header = String.fromCharCode(...content.subarray(0, HEADER_LENGTH));
  return SIGNATURES.find(([, signature]) => signature.test(header))?.[0];
};
