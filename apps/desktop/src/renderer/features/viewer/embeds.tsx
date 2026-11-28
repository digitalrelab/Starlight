import {
  type EntryTarget,
  type FileSource,
  type LinkBase,
  type LinkedEntry,
  linkTargetOf,
} from "@starlight/client";
import { embedPreviews } from "@starlight/markdown/editor";
import { cn } from "@starlight/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { LinkPortals } from "#renderer/features/editor/link-portals.tsx";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { entryLink } from "#renderer/features/navigation/entry-links.ts";
import { itemKindOf, KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { fittedSize } from "#renderer/lib/fitted-size.ts";
import { Audio, Picture, Video } from "./media.tsx";
import { embeddedPictureUrl, mediaPresentationOf } from "./presentation.ts";

const PICTURE_WIDTH = 640;
const MAX_HEIGHT = 480;
const UNKNOWN_DIMENSIONS = { width: 16, height: 9 };

const card = "flex items-center gap-2 rounded-md bg-neutral px-3 py-2";

const targetOf = (url: string): EntryTarget | undefined => {
  const target = linkTargetOf(url);
  return target?._tag === "Chat" ? undefined : target;
};

const Unavailable = ({ children }: { readonly children: ReactNode }) => (
  <div className={cn(card, "text-subtlest")}>
    <KindIcon kind="other" size={16} className="shrink-0" />
    {children}
  </div>
);

const EntryCard = ({ linked }: { readonly linked: LinkedEntry }) => {
  const { entry, token } = linked;
  const link = entryLink(linked);
  if (!link) return <Unavailable>{entry.name} isn’t in a project</Unavailable>;
  return (
    <Link
      {...link}
      className={cn(card, "text-default no-underline focus-ring highlighted:bg-neutral-hovered")}
    >
      <EntryIcon kind={itemKindOf(entry)} token={token} />
      <span className="truncate">{entry.name}</span>
    </Link>
  );
};

interface FrameProps {
  readonly dimensions: FileSource["dimensions"];
  readonly maxWidth?: number | undefined;
  readonly children: ReactNode;
}

const Frame = ({ dimensions, maxWidth, children }: FrameProps) => (
  <div
    className="relative overflow-hidden rounded-md"
    style={{ ...fittedSize(dimensions ?? UNKNOWN_DIMENSIONS, MAX_HEIGHT), maxWidth }}
  >
    {children}
  </div>
);

const LinkedPreview = ({ linked, label }: { readonly linked: LinkedEntry; readonly label: string }) => {
  const { source, entry } = linked;
  const presentation = source ? mediaPresentationOf(entry.name) : undefined;
  if (!source || !presentation) return <EntryCard linked={linked} />;
  switch (presentation) {
    case "video":
      return (
        <Frame dimensions={source.dimensions}>
          <Video source={source} />
        </Frame>
      );
    case "audio":
      return (
        <div className="h-72 overflow-hidden rounded-md bg-neutral">
          <Audio source={source} />
        </div>
      );
    case "image":
    case "rendition":
      return (
        <Frame dimensions={source.dimensions} maxWidth={source.dimensions?.width}>
          <Picture
            key={source.token}
            name={label || entry.name}
            source={source}
            url={embeddedPictureUrl(source, entry.name, PICTURE_WIDTH)}
          />
        </Frame>
      );
  }
};

interface EmbedProps {
  readonly base: LinkBase;
  readonly target: EntryTarget;
  readonly label: string;
}

const Embed = ({ base, target, label }: EmbedProps) => {
  const { queries } = useStarlight();
  const { data: linked, isPending } = useQuery({
    ...queries.linkedEntry(base, target),
    placeholderData: keepPreviousData,
  });
  if (isPending) return null;
  return (
    <div className="py-3">
      {linked ? (
        <LinkedPreview linked={linked} label={label} />
      ) : (
        <Unavailable>Can’t open this file</Unavailable>
      )}
    </div>
  );
};

export const useEmbeds = (base: LinkBase) => {
  const [{ extension, hosts }] = useState(() => embedPreviews((url) => targetOf(url) !== undefined));
  return {
    extension,
    element: (
      <LinkPortals
        hosts={hosts}
        render={({ url, label }) => {
          const target = targetOf(url);
          return target && <Embed base={base} target={target} label={label} />;
        }}
      />
    ),
  };
};
