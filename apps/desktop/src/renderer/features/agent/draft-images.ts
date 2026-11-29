import { isChatImageType, MAX_PROMPT_IMAGE_BYTES, MAX_PROMPT_IMAGES } from "@starlight/client";
import { createStore, type Store, useStore } from "@starlight/store";
import { defineRecords } from "#renderer/lib/records.ts";
import { defineStoredFamily, json } from "#renderer/lib/storage.ts";

const WRONG_TYPE = "Only PNG, JPEG, GIF and WebP images can be added.";
const TOO_LARGE = `Images can’t be larger than ${MAX_PROMPT_IMAGE_BYTES / 1024 ** 2} MB.`;
const TOO_MANY = `You can add up to ${MAX_PROMPT_IMAGES} images to a message.`;
const UNREADABLE = "Can’t open this image.";

export interface DraftImage {
  readonly id: string;
  readonly content: Blob;
  readonly url: string;
}

interface SavedImage extends Pick<DraftImage, "id" | "content"> {
  readonly draftId: string;
}

interface ImageDraft {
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

const problemWith = (files: ReadonlyArray<File>, count: number) => {
  if (files.some(({ type }) => !isChatImageType(type))) return WRONG_TYPE;
  if (files.some(({ size }) => size > MAX_PROMPT_IMAGE_BYTES)) return TOO_LARGE;
  return count + files.length > MAX_PROMPT_IMAGES ? TOO_MANY : null;
};

const copyOf = async (file: File): Promise<DraftImage> => {
  const content = new Blob([await file.arrayBuffer()], { type: file.type });
  const preview = new Image();
  preview.src = URL.createObjectURL(content);
  try {
    await preview.decode();
  } catch {
    URL.revokeObjectURL(preview.src);
    throw new Error(UNREADABLE);
  }
  return { id: crypto.randomUUID(), content, url: preview.src };
};

export const addDraftImages = async (draft: ImageDraft, files: ReadonlyArray<File>) => {
  const problem = problemWith(files, draft.images.get().length);
  if (problem !== null) throw new Error(problem);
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
  draft.images.set([...draft.images.get(), ...added.map(({ id }) => id)]);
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

export const useDraftImages = ({ images }: ImageDraft) => {
  const ids = useStore(images);
  const all = useStore(opened);
  return ids.length === 0 ? NONE : all && ids.flatMap((id) => all.get(id) ?? []);
};

export const readDraftImages = (images: ReadonlyArray<DraftImage>) =>
  Promise.all(images.map(async ({ content }) => new Uint8Array(await content.arrayBuffer())));
