import { createStore, type Store } from "@starlight/store";
import { defineFamily } from "./define-family.ts";

const PREFIX = "starlight.";

interface Codec<Value> {
  readonly decode: (raw: string) => Value | undefined;
  readonly encode: (value: Value) => string;
}

const verbatim = <Value extends string>(value: Value) => value;

export const oneOf = <Value extends string>(values: readonly Value[]): Codec<Value> => ({
  decode: (raw) => values.find((value) => value === raw),
  encode: verbatim,
});

export const anyString: Codec<string> = { decode: verbatim, encode: verbatim };

export const json = <Value>(decode: (value: unknown) => Value): Codec<Value> => ({
  decode: (raw) => {
    try {
      return decode(JSON.parse(raw));
    } catch {
      return undefined;
    }
  },
  encode: JSON.stringify,
});

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const followers = new Map<string, Set<(raw: string | null) => void>>();

window.addEventListener("storage", ({ key, newValue }) => {
  if (key === null) return;
  for (const onChange of followers.get(key) ?? []) onChange(newValue);
});

const follow = (key: string, onChange: (raw: string | null) => void) => {
  const keyed = followers.get(key) ?? new Set();
  keyed.add(onChange);
  followers.set(key, keyed);
};

const write = (key: string, value: string | undefined) => {
  try {
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
};

export const defineStored = <Value>(name: string, codec: Codec<Value>, fallback: Value): Store<Value> => {
  const key = PREFIX + name;
  const parse = (raw: string | null) => (raw === null ? undefined : codec.decode(raw)) ?? fallback;
  const unset = codec.encode(fallback);
  const store = createStore(parse(read(key)));

  follow(key, (raw) => store.set(parse(raw)));

  return {
    ...store,
    set: (next) => {
      const encoded = codec.encode(next);
      if (encoded === codec.encode(store.get())) return;
      write(key, encoded === unset ? undefined : encoded);
      store.set(next);
    },
  };
};

export const defineStoredFamily = <Value>(
  nameOf: (id: string) => string,
  codec: Codec<Value>,
  fallback: Value,
) => defineFamily((id) => defineStored(nameOf(id), codec, fallback));
