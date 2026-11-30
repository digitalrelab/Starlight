import type { ChatResult } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { embedSize, pictureLook } from "#renderer/features/viewer/embed-look.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

interface Props {
  readonly picture: NonNullable<ChatResult["picture"]>;
}

export const ResultPicture = ({ picture: { ref, description } }: Props) => {
  const { queries } = useStarlight();
  const { data: opened, isPending } = useQuery(queries.openedFile(ref));
  if (isPending) return <div className="bg-neutral" style={embedSize(null)} />;
  if (!opened?.source) {
    return <p className="p-4 text-base text-subtle">This picture isn’t available anymore</p>;
  }
  const { style, content } = pictureLook(opened.entry, opened.source, description);
  return (
    <div className="relative mx-auto" style={style}>
      {content}
    </div>
  );
};
