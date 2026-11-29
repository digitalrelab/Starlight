import {
  isChatImageType,
  MAX_AGENT_IMAGE_BYTES,
  MAX_PROMPT_IMAGES,
  UnsupportedChatImage,
} from "@starlight/client";
import { createStore, type Store, useStore } from "@starlight/store";
import { convertImage } from "#renderer/lib/convert-image.ts";
import { defineRecords } from "#renderer/lib/records.ts";
import { defineStoredFamily, json } from "#renderer/lib/storage.ts";

const MAX_PASTED_MB = 50;
const SHRUNK = { type: "image/webp", quality: 0.9 };
const SHRUNK_EDGE = 2048;
const TOO_LARGE = `Images can’t be larger than ${MAX_PASTED_MB} MB.`;
const TOO_MANY = `You can add up to ${MAX_PROMPT_IMAGES} images to a message.`;
const TOO_DETAILED = "Starlight couldn’t make this image small enough to send.";
const UNREADABLE = "Can’t open this image.";

export interface DraftImage {
  readonly id: string;
  readonly content: Blob;
  readonly url: string;
}

interface SavedImage extends Pick<DraftImage, "id" | "content"> {
  readonly draftId: string;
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

const open = (images: ReadonlyArray<DraftImage>) =>
  opened.set(new Map([...(opened.get() ?? []), ...images.map((image) => [image.id, image] as const)]));

const removeSaved = (ids: ReadonlyArray<string>) => saved.remove(ids).catch(() => undefined);

const restore = async () => {
  const images = await saved.list().catch(() => []);
  const isKept = ({ id, draftId }: SavedImage) => draftImageIds(draftId).get().includes(id);
  open(images.filter(isKept).map(({ id, content }) => ({ id, content, url: URL.createObjectURL(content) })));
  await removeSaved(images.filter((image) => !isKept(image)).map(({ id }) => id));
};

const restored = restore();

const ensureAllowed = (files: ReadonlyArray<Blob>, count: number) => {
  if (files.some(({ type }) => !isChatImageType(type))) throw new UnsupportedChatImage();
  if (files.some(({ size }) => size > MAX_PASTED_MB * 1024 ** 2)) throw new Error(TOO_LARGE);
  if (count + files.length > MAX_PROMPT_IMAGES) throw new Error(TOO_MANY);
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

const copyOf = async (file: Blob): Promise<DraftImage> => {
  const content = await contentOf(file);
  const preview = new Image();
  preview.src = URL.createObjectURL(content);
  await preview.decode().catch(() => {
    URL.revokeObjectURL(preview.src);
    failUnreadable();
  });
  return { id: crypto.randomUUID(), content, url: preview.src };
};

export const saveDraftImages = async (draft: DraftImageList, files: ReadonlyArray<Blob>) => {
  ensureAllowed(files, draft.images.get().length);
  await restored;
  const added: Array<DraftImage> = [];
  try {
    for (const file of files) added.push(await copyOf(file));
    await saved.put(added.map(({ id, content }) => ({ id, content, draftId: draft.id })));
  } catch (error) {
    for (const { url } of added) URL.revokeObjectURL(url);
    throw error;
  }
  open(added);
  return added.map(({ id }) => id);
};

export const deleteDraftImages = (ids: ReadonlyArray<string>) => {
  if (ids.length === 0) return;
  const rest = new Map(opened.get());
  for (const id of ids) {
    const image = rest.get(id);
    if (image) URL.revokeObjectURL(image.url);
    rest.delete(id);
  }
  if (opened.get()) opened.set(rest);
  void removeSaved(ids);
};

const discards = new Map<string, number>();

export const discardDraftImages = ({ id, images }: DraftImageList) => {
  discards.set(id, (discards.get(id) ?? 0) + 1);
  const ids = images.get();
  images.set([]);
  deleteDraftImages(ids);
};

export const addDraftImages = async (draft: DraftImageList, files: ReadonlyArray<Blob>) => {
  const discardsBefore = discards.get(draft.id);
  const added = await saveDraftImages(draft, files);
  if (discards.get(draft.id) === discardsBefore) draft.images.set([...draft.images.get(), ...added]);
  else deleteDraftImages(added);
};

export const useDraftImages = ({ images }: DraftImageList) => {
  const ids = useStore(images);
  const all = useStore(opened);
  return ids.length === 0 ? NONE : all && ids.flatMap((id) => all.get(id) ?? []);
};

export const readDraftImages = async (images: ReadonlyArray<DraftImage>) => {
  if (images.length > MAX_PROMPT_IMAGES) throw new Error(TOO_MANY);
  return Promise.all(images.map(async ({ content }) => new Uint8Array(await content.arrayBuffer())));
};
