import type {
  ChatDetail,
  Generation,
  GenerationEnded,
  GenerationResult,
  MessagePart,
} from "@starlight/client";
import { AudioWaveSolidIcon, VideoSolidIcon } from "@starlight/icons";
import { cn } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { ExportMediaButton } from "#renderer/features/export/export-actions.tsx";
import { COMPACT_AUDIO_SIZE, embedSize, playerLook } from "#renderer/features/viewer/embed-look.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import type { RenderImage } from "#renderer/features/agent/chat-image.ts";
import { LoadingPlaceholder } from "#renderer/features/agent/loading-placeholder.tsx";
import { EMBED_FRAME } from "#renderer/features/agent/media-embed.tsx";

type PlayerKind = Exclude<Generation["kind"], "image">;

const PLAYERS = {
  video: { name: "Video", icon: VideoSolidIcon, size: embedSize(null) },
  audio: { name: "Audio", icon: AudioWaveSolidIcon, size: COMPACT_AUDIO_SIZE },
} as const satisfies Record<PlayerKind, unknown>;

const resultOf = (id: string) => {
  const matches = (part: MessagePart): part is GenerationEnded =>
    part._tag === "GenerationEnded" && part.id === id;
  return ({ messages, draft }: ChatDetail) => {
    for (const { parts } of messages) {
      const match = parts.find(matches);
      if (match) return match.result;
    }
    return draft?.parts.find(matches)?.result ?? null;
  };
};

interface PlayerProps {
  readonly chatId: string;
  readonly projectId: string;
  readonly kind: PlayerKind;
  readonly result: Extract<GenerationResult, { readonly _tag: "Ready" }>;
}

const GeneratedPlayer = ({ chatId, projectId, kind, result: { file, type } }: PlayerProps) => {
  const { queries } = useStarlight();
  const { data: source, isError } = useQuery(queries.chatFile(chatId, file));
  const { name, icon, size } = PLAYERS[kind];
  if (isError) return <p className="text-sm text-danger">Can’t open this {kind}</p>;
  if (!source) return <div className="rounded-md bg-neutral" style={size} />;
  const { className, style, content } = playerLook(kind, source, { compactAudio: true });
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label={name} className={cn(EMBED_FRAME, "group/embed", className)} style={style}>
        {content}
      </div>
      <div role="group" aria-label={`${name} actions`} className="-ml-1 flex h-control-sm gap-1">
        <ExportMediaButton
          size="sm"
          chatId={chatId}
          projectId={projectId}
          file={file}
          type={type}
          name={name}
          icon={icon}
        />
      </div>
    </div>
  );
};

const Generating = ({ kind }: { readonly kind: PlayerKind }) => (
  <div
    role="status"
    aria-label={`Generating ${kind}`}
    className="group/loading relative overflow-hidden rounded-lg"
    style={PLAYERS[kind].size}
  >
    <LoadingPlaceholder showsDots />
  </div>
);

interface Props {
  readonly chatId: string;
  readonly projectId: string;
  readonly part: Generation;
  readonly renderImage: RenderImage;
}

export const GeneratedMedia = ({ chatId, projectId, part: { id, kind }, renderImage }: Props) => {
  const { queries } = useStarlight();
  const { data: result = null } = useQuery({ ...queries.chat(chatId), select: resultOf(id) });
  if (result?._tag === "Failed") return <p className="text-sm text-danger">{result.message}</p>;
  if (kind === "image") return renderImage(result ?? { _tag: "Generating" });
  return result ? (
    <GeneratedPlayer chatId={chatId} projectId={projectId} kind={kind} result={result} />
  ) : (
    <Generating kind={kind} />
  );
};
