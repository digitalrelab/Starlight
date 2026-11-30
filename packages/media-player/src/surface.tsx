import { cn } from "cn";
import { useState } from "react";
import { usePlayer } from "./engine.tsx";
import { Visualizer } from "./visualizer.tsx";

const fit = "size-full object-contain";

export const VideoSurface = ({ poster }: { readonly poster: string | undefined }) => {
  const { src, state, attachMedia, togglePlayback } = usePlayer();
  return (
    <>
      {poster ? (
        <img
          src={poster}
          alt=""
          draggable={false}
          className={cn(
            fit,
            "absolute inset-0 transition-opacity duration-150",
            state.started && state.hasFrame && !state.failed && "opacity-0",
          )}
          onClick={togglePlayback}
        />
      ) : null}
      <video
        ref={attachMedia}
        src={src}
        crossOrigin="anonymous"
        className={cn(fit, "relative transition-opacity duration-300", state.ended && "opacity-40")}
        onClick={togglePlayback}
      />
    </>
  );
};

const VISUALIZER_BARS = 15;

export const AudioSurface = ({ cover }: { readonly cover: string | undefined }) => {
  const { src, media, state, isOnScreen, compact, attachMedia, togglePlayback } = usePlayer();
  const [loaded, setLoaded] = useState<string>();
  const [failed, setFailed] = useState<string>();
  const visualizer = (className: string) =>
    media && !state.failed ? (
      <Visualizer
        media={media}
        active={isOnScreen && !state.paused}
        bars={VISUALIZER_BARS}
        className={className}
      />
    ) : null;
  return (
    <>
      <div
        className={cn(
          "absolute inset-0 flex items-center justify-center",
          compact ? "pb-floating-bar" : "p-6 pb-24",
        )}
        onClick={togglePlayback}
      >
        {cover !== undefined && cover !== failed ? (
          <div
            className={cn(
              "relative motion-safe:transition-[scale,opacity] motion-safe:duration-500 motion-safe:ease-out",
              cover !== loaded && "opacity-0",
              state.paused && "scale-94",
            )}
          >
            <img
              src={cover}
              alt=""
              draggable={false}
              className="absolute inset-0 size-full scale-110 opacity-60 blur-2xl"
            />
            <img
              src={cover}
              alt=""
              draggable={false}
              onLoad={() => setLoaded(cover)}
              onError={() => setFailed(cover)}
              className="relative size-72 rounded-lg object-cover shadow-overlay"
            />
            {visualizer("absolute top-full left-0 mt-8 h-12 w-full gap-2 text-default")}
          </div>
        ) : (
          visualizer(cn("w-full text-subtle", compact ? "h-8 max-w-48 gap-1.5" : "h-40 max-w-lg gap-3"))
        )}
      </div>
      <audio ref={attachMedia} src={src} crossOrigin="anonymous" />
    </>
  );
};
