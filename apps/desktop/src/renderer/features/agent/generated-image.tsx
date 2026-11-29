import { FolderDownloadIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { ImageState } from "@starlight/client";
import { IconButton, Skeleton, toastFailure, toasts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useNewFileDirectory } from "#renderer/features/projects/use-new-file-directory.ts";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";
import { embedSize, pictureLook } from "#renderer/features/viewer/embed-look.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

const IMAGE = { name: "Image.png" };
const LABEL = "Generated image";
const PLACEHOLDER_SIZE = embedSize({ width: 1, height: 1 });

type ReadyImage = Extract<ImageState, { readonly _tag: "Ready" }>["file"];

interface SaveProps {
  readonly chatId: string;
  readonly projectId: string;
  readonly image: ReadyImage;
}

const SaveButton = ({ chatId, projectId, image }: SaveProps) => {
  const { queries, mutations } = useStarlight();
  const open = useOpenEntry();
  const { data: project } = useQuery(queries.project(projectId));
  const directory = useNewFileDirectory(project);
  const save = useMutation({
    ...mutations.saveChatImage(chatId, image),
    onSuccess: (saved) => {
      const toast = toasts.add({
        title: "Image saved to project",
        actionProps: {
          children: "Open",
          onClick: () => {
            toasts.close(toast);
            void open(saved);
          },
        },
      });
    },
    onError: (error) => toastFailure("Couldn’t save the image", error.message),
  });
  return (
    <IconButton
      size="sm"
      icon={FolderDownloadIcon}
      label="Save to Project"
      disabled={directory === null || save.isPending}
      onClick={() => directory && save.mutate(directory)}
    />
  );
};

interface PictureProps {
  readonly chatId: string;
  readonly projectId: string | null;
  readonly image: ReadyImage;
}

const GeneratedPicture = ({ chatId, projectId, image }: PictureProps) => {
  const { queries } = useStarlight();
  const { data: source, error } = useQuery(queries.chatImage(chatId, image));
  if (error) return <p className="text-sm text-danger">Can’t open this image</p>;
  if (!source) return <div className="rounded-md bg-neutral" style={PLACEHOLDER_SIZE} />;
  const { style, content } = pictureLook(IMAGE, source, LABEL);
  return (
    <div className="group/image relative overflow-hidden rounded-md select-none" style={style}>
      {content}
      {projectId === null ? null : (
        <div className="absolute top-1 right-1 z-10 rounded-full bg-surface-overlay p-0.5 opacity-0 shadow-overlay transition-opacity group-focus-within/image:opacity-100 group-hover/image:opacity-100">
          <SaveButton chatId={chatId} projectId={projectId} image={image} />
        </div>
      )}
    </div>
  );
};

export type RenderImage = (state: ImageState) => ReactNode;

export const generatedImages =
  (chatId: string, projectId: string | null): RenderImage =>
  (state) => {
    switch (state._tag) {
      case "Generating":
        return <Skeleton className="rounded-md" style={PLACEHOLDER_SIZE} />;
      case "Ready":
        return <GeneratedPicture chatId={chatId} projectId={projectId} image={state.file} />;
      case "Failed":
        return <p className="text-sm text-danger">{state.message}</p>;
    }
  };
