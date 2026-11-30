import { createContext, type ReactNode, useState } from "react";
import { listen } from "./media.ts";

const createPositions = () => {
  const positions = new Map<string, number>();
  const players = new Set<HTMLMediaElement>();

  const restore = (media: HTMLMediaElement) => {
    const position = positions.get(media.src);
    if (position !== undefined) media.currentTime = position;
  };

  return {
    restore,
    track: (media: HTMLMediaElement) => {
      players.add(media);
      const unlisten = listen(media, ["timeupdate"], () =>
        positions.set(media.src, media.ended ? 0 : media.currentTime),
      );
      return () => {
        unlisten();
        players.delete(media);
        for (const player of players) if (player.src === media.src && player.paused) restore(player);
      };
    },
  };
};

export const PositionsContext = createContext<ReturnType<typeof createPositions> | null>(null);

export const SharedPositions = ({ children }: { readonly children: ReactNode }) => {
  const [positions] = useState(createPositions);
  return <PositionsContext value={positions}>{children}</PositionsContext>;
};
