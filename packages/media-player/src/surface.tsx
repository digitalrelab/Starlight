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

type Cover = "loading" | "shown" | "missing";

export const AudioSurface = ({ artwork }: { readonly artwork: string | undefined }) => {
  const { src, media, state, attachMedia, togglePlayback } = usePlayer();
  const [cover, setCover] = useState<Cover>(artwork ? "loading" : "missing");
  const visualizer = (className: string) =>
    media && !state.failed ? (
      <Visualizer media={media} active={!state.paused} bars={VISUALIZER_BARS} className={className} />
    ) : null;
  return (
    <>
      <div className="absolute inset-0 flex items-center justify-center p-6 pb-24" onClick={togglePlayback}>
        {cover !== "missing" ? (
          <div
            className={cn(
              "relative motion-safe:transition-[scale,opacity] motion-safe:duration-500 motion-safe:ease-out",
              cover === "loading" && "opacity-0",
              state.paused && "scale-94",
            )}
          >
            <img
              src={artwork}
              alt=""
              draggable={false}
              className="absolute inset-0 size-full scale-110 opacity-60 blur-2xl"
            />
            <img
              src={artwork}
              alt=""
              draggable={false}
              onLoad={() => setCover("shown")}
              onError={() => setCover("missing")}
              className="relative size-72 rounded-lg object-cover shadow-overlay"
            />
            {visualizer("absolute top-full left-0 mt-8 h-12 w-full gap-2 text-default")}
          </div>
        ) : (
          visualizer("h-40 w-full max-w-lg gap-3 text-subtle")
        )}
      </div>
      <audio ref={attachMedia} src={src} crossOrigin="anonymous" />
    </>
  );
};
