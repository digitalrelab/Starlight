import { Effect, Stream } from "effect";

const BOM = new Uint8Array([0xef, 0xbb, 0xbf]);

const startsWith = (bytes: Uint8Array, prefix: Uint8Array) =>
  bytes.length >= prefix.length && prefix.every((byte, index) => bytes[index] === byte);

export const joined = (first: Uint8Array, second: Uint8Array) => {
  const bytes = new Uint8Array(first.length + second.length);
  bytes.set(first);
  bytes.set(second, first.length);
  return bytes;
};

export const decodeText = (bytes: Uint8Array) => Stream.mkString(Stream.decodeText(Stream.succeed(bytes)));

export const encodeText = (text: string) =>
  Stream.runFold(Stream.encodeText(Stream.succeed(text)), () => new Uint8Array(), joined);

export const decodeLossless = Effect.fnUntraced(function* (bytes: Uint8Array) {
  const mark = startsWith(bytes, BOM) ? BOM : new Uint8Array();
  const encode = (text: string) => Effect.map(encodeText(text), (encoded) => joined(mark, encoded));
  const text = yield* decodeText(bytes.subarray(mark.length));
  const restored = yield* encode(text);
  return restored.length === bytes.length && startsWith(bytes, restored) ? { text, encode } : undefined;
});
