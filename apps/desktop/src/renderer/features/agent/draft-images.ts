import {
  isChatImageType,
  MAX_AGENT_IMAGE_BYTES,
  MAX_PREVIEW_BYTES,
  MAX_PROMPT_IMAGES,
  type PromptImage,
  UnsupportedChatImage,
} from "@starlight/client";
import { createStore, type Store, useStore } from "@starlight/store";
import { convertImage, shrinkImage } from "#renderer/lib/convert-image.ts";
import { defineFamily } from "#renderer/lib/define-family.ts";
import { IMAGE_TOO_LARGE, isWithinImageLimit } from "#renderer/lib/image-limit.ts";
import { mapConcurrently } from "#renderer/lib/map-concurrently.ts";
import { defineRecords } from "#renderer/lib/records.ts";
import { defineStoredFamily, json } from "#renderer/lib/storage.ts";

const COPY_CONCURRENCY = 3;
const SHRUNK = { type: "image/webp", quality: 0.9 };
const SHRUNK_EDGE = 2048;
const PREVIEW = { type: "image/webp", quality: 0.8 };
const PREVIEW_EDGE = 512;
const TOO_MANY = `${MAX_PROMPT_IMAGES} images max`;
const TOO_DETAILED = "Image too large";
const UNREADABLE = "Can’t open image";

interface SavedImage {
  readonly id: string;
  readonly draftId: string;
  readonly content: Blob;
  readonly preview?: Blob | null;
}

export interface DraftImage extends SavedImage {
  readonly url: string;
  readonly previewUrl: string;
}

export interface DraftImageList {
  readonly id: string;
  readonly images: Store<ReadonlyArray<string>>;
}

const NONE: ReadonlyArray<DraftImage> = [];

const toIds = (value: unknown): ReadonlyArray<string> =>
  Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];

export const draftImageIds = defineStoredFamily((draftId) => `chat-draft-images.${draftId}`, json(toIds), []);

const saved = defineRecords<SavedImage>("draft-images");

const opened = createStore<ReadonlyMap<string, DraftImage> | null>(null);

const withUrls = (image: SavedImage): DraftImage => {
  const url = URL.createObjectURL(image.content);
  return { ...image, url, previewUrl: image.preview ? URL.createObjectURL(image.preview) : url };
};

const open = (images: ReadonlyArray<SavedImage>) =>
  opened.set(
    new Map([...(opened.get() ?? []), ...images.map((image) => [image.id, withUrls(image)] as const)]),
  );

const removeSaved = (ids: ReadonlyArray<string>) => saved.remove(ids).catch(() => undefined);

const restore = async () => {
  const images = await saved.list().catch(() => []);
  const isKept = ({ id, draftId }: SavedImage) => draftImageIds(draftId).get().includes(id);
  open(images.filter(isKept));
  await removeSaved(images.filter((image) => !isKept(image)).map(({ id }) => id));
};

const restored = restore();

const ensureRoom = ({ images }: DraftImageList, count: number) => {
  if (images.get().length + count > MAX_PROMPT_IMAGES) throw new Error(TOO_MANY);
};

const ensureAllowed = (files: ReadonlyArray<Blob>) => {
  if (files.some(({ type }) => !isChatImageType(type))) throw new UnsupportedChatImage();
  if (!files.every(isWithinImageLimit)) throw new Error(IMAGE_TOO_LARGE);
};

const failUnreadable = () => {
  throw new Error(UNREADABLE);
};

const contentOf = async (file: Blob) => {
  const copy = new Blob([await file.arrayBuffer().catch(failUnreadable)], { type: file.type });
  if (copy.size <= MAX_AGENT_IMAGE_BYTES) return copy;
  const shrunk = await convertImage(copy, SHRUNK, SHRUNK_EDGE).catch(failUnreadable);
  if (shrunk.size > MAX_AGENT_IMAGE_BYTES) throw new Error(TOO_DETAILED);
  return shrunk;
};

const previewOf = async (content: Blob) => {
  const preview = await shrinkImage(content, PREVIEW, PREVIEW_EDGE);
  return preview && preview.size <= MAX_PREVIEW_BYTES ? preview : null;
};

const copyOf = async (file: Blob, draftId: string): Promise<SavedImage> => {
  const content = await contentOf(file);
  const preview = await previewOf(content).catch(failUnreadable);
  return { id: crypto.randomUUID(), draftId, content, preview };
};

export const saveDraftImages = async (draft: DraftImageList, files: ReadonlyArray<Blob>) => {
  ensureAllowed(files);
  ensureRoom(draft, files.length);
  await restored;
  const added = await mapConcurrently(files, COPY_CONCURRENCY, (file) => copyOf(file, draft.id));
  await saved.put(added);
  open(added);
  return added.map(({ id }) => id);
};

export const loadDraftImages = async (
  draft: DraftImageList,
  loads: ReadonlyArray<() => Promise<Blob>>,
): Promise<ReadonlyArray<string>> => {
  if (loads.length === 0) return [];
  ensureRoom(draft, loads.length);
  const files = await mapConcurrently(loads, COPY_CONCURRENCY, (load) => load().catch(failUnreadable));
  return saveDraftImages(draft, files);
};

const lastAddition = defineFamily(() => createStore<Promise<unknown> | null>(null));

export const queueAddition = <Result>({ id }: DraftImageList, add: () => Promise<Result>) => {
  const last = lastAddition(id);
  const addition = Promise.resolve(last.get())
    .then(add, add)
    .finally(() => {
      if (last.get() === addition) last.set(null);
    });
  last.set(addition);
  return addition;
};

export const useIsAdding = ({ id }: DraftImageList) =>
  useStore(lastAddition(id), (addition) => addition !== null);

export const deleteDraftImages = (ids: ReadonlyArray<string>) => {
  if (ids.length === 0) return;
  const rest = new Map(opened.get());
  for (const id of ids) {
    const image = rest.get(id);
    if (image) {
      URL.revokeObjectURL(image.url);
      URL.revokeObjectURL(image.previewUrl);
    }
    rest.delete(id);
  }
  if (opened.get()) opened.set(rest);
  void removeSaved(ids);
};

export const useDraftImages = ({ images }: DraftImageList) => {
  const ids = useStore(images);
  const all = useStore(opened);
  return ids.length === 0 ? NONE : all && ids.flatMap((id) => all.get(id) ?? []);
};

const bytesOf = async (image: Blob) => new Uint8Array(await image.arrayBuffer());

export const readDraftImages = async (
  images: ReadonlyArray<DraftImage>,
): Promise<ReadonlyArray<PromptImage>> => {
  if (images.length > MAX_PROMPT_IMAGES) throw new Error(TOO_MANY);
  return Promise.all(
    images.map(async ({ content, preview }) => ({
      content: await bytesOf(content),
      preview: preview ? await bytesOf(preview) : null,
    })),
  );
};
