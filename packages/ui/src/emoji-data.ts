import type { EmojiDataResolver } from "frimousse";

const SUPPORTED_EMOJI_VERSION = 15;

const SKIN_TONES = {
  light: "Light",
  "medium-light": "Medium-light",
  medium: "Medium",
  "medium-dark": "Medium-dark",
  dark: "Dark",
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const load = async () => {
  const [{ default: emojis }, { default: messages }] = await Promise.all([
    import("emojibase-data/en/data.json"),
    import("emojibase-data/en/messages.json"),
  ]);
  const flags = messages.subgroups.find(({ key }) => key === "country-flag")?.order;
  return {
    locale: "en" as const,
    categories: messages.groups
      .filter(({ key }) => key !== "component")
      .map(({ order, message }) => ({ index: order, label: capitalize(message) })),
    skinTones: SKIN_TONES,
    emojis: emojis.flatMap(({ emoji, group, version, label, tags, subgroup }) =>
      group === undefined || version > SUPPORTED_EMOJI_VERSION
        ? []
        : [
            {
              emoji,
              category: group,
              version,
              label: capitalize(label),
              tags: tags ?? [],
              countryFlag: subgroup === flags || undefined,
            },
          ],
    ),
  };
};

let data: ReturnType<typeof load> | undefined;

export const resolveEmojiData: EmojiDataResolver = () =>
  (data ??= load().catch((error: unknown) => {
    data = undefined;
    throw error;
  }));
