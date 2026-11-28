import { OverlayContainer, type ShortcutBinding, useShortcuts } from "@starlight/ui";
import { cn } from "cn";
import { type ComponentProps, createContext, use, useEffect, useState, useSyncExternalStore } from "react";
import { type Acknowledgement, createEcho } from "./echo.tsx";
import { levelOf, play, seekBy, setVolume, toggle, toggleMute, useMediaSnapshot } from "./media.ts";
import { applySettings, type PlayerSettings, type PlayerSettingsStore, recordSettings } from "./settings.ts";
import { isOccupied, statusOf } from "./status.ts";

const SEEK_STEP = 5;
const VOLUME_STEP = 0.1;

const useFullscreen = (element: HTMLElement | null) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => setIsFullscreen(element !== null && document.fullscreenElement === element);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [element]);

  const toggleFullscreen = () => {
    const toggled = isFullscreen ? document.exitFullscreen() : element?.requestFullscreen();
    toggled?.catch(() => {});
  };

  return { isFullscreen, toggleFullscreen };
};

export interface EngineOptions {
  readonly src: string;
  readonly autoPlay: boolean;
  readonly hasPageShortcuts: boolean;
  readonly settings: PlayerSettingsStore;
  readonly onKey: () => void;
}

export const usePlayerEngine = ({ src, autoPlay, hasPageShortcuts, settings, onKey }: EngineOptions) => {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [media, setMedia] = useState<HTMLMediaElement | null>(null);
  const [echo] = useState(createEcho);
  const state = useMediaSnapshot(media);
  const { isFullscreen, toggleFullscreen } = useFullscreen(root);
  const status = statusOf(state);
  const isVideo = media instanceof HTMLVideoElement;

  const acknowledge = (acknowledgement: Acknowledgement) => {
    if (!isOccupied(status)) echo.acknowledge(acknowledgement);
  };

  const attachMedia = (node: HTMLMediaElement | null) => {
    setMedia(node);
    if (!node) return;
    applySettings(node, settings.get());
    if (autoPlay) play(node);
  };

  const togglePlayback = () => {
    if (!media) return;
    toggle(media);
    acknowledge({ kind: media.paused ? "pause" : "play" });
  };

  const bindings: ReadonlyArray<ShortcutBinding> = media
    ? [
        { shortcut: ["Space"], run: togglePlayback },
        { shortcut: ["k"], run: togglePlayback },
        {
          shortcut: ["ArrowLeft"],
          run: () => acknowledge({ kind: "seek", seconds: seekBy(media, -SEEK_STEP) }),
        },
        {
          shortcut: ["ArrowRight"],
          run: () => acknowledge({ kind: "seek", seconds: seekBy(media, SEEK_STEP) }),
        },
        {
          shortcut: ["ArrowUp"],
          run: () => acknowledge({ kind: "volume", level: setVolume(media, levelOf(media) + VOLUME_STEP) }),
        },
        {
          shortcut: ["ArrowDown"],
          run: () => acknowledge({ kind: "volume", level: setVolume(media, levelOf(media) - VOLUME_STEP) }),
        },
        { shortcut: ["m"], run: () => acknowledge({ kind: "volume", level: toggleMute(media) }) },
        { shortcut: ["f"], run: isVideo ? toggleFullscreen : undefined },
      ]
    : [];

  useShortcuts(
    bindings.map(({ shortcut, run }) => ({
      shortcut,
      run:
        run &&
        (() => {
          run();
          onKey();
        }),
    })),
    { element: root, page: hasPageShortcuts },
  );

  useEffect(() => (media ? recordSettings(media, settings) : undefined), [media, settings]);

  useEffect(() => {
    if (state.failed && !state.paused) media?.pause();
  }, [media, state.failed, state.paused]);

  return {
    src,
    media,
    state,
    status,
    root,
    setRoot,
    attachMedia,
    togglePlayback,
    echo,
    settings,
    isVideo,
    isFullscreen,
    toggleFullscreen,
    hasPageShortcuts,
  };
};

export type PlayerEngine = ReturnType<typeof usePlayerEngine>;

export const PlayerContext = createContext<PlayerEngine | null>(null);

export const usePlayer = () => {
  const engine = use(PlayerContext);
  if (engine === null) throw new Error("usePlayer needs a PlayerContext");
  return engine;
};

export const usePlayerSetting = <Key extends keyof PlayerSettings>(key: Key) => {
  const { settings } = usePlayer();
  return useSyncExternalStore(settings.subscribe, () => settings.get()[key]);
};

export const PlayerFrame = ({
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "ref" | "tabIndex">) => {
  const { root, setRoot, isFullscreen, hasPageShortcuts } = usePlayer();
  return (
    <div
      ref={setRoot}
      tabIndex={hasPageShortcuts ? undefined : -1}
      className={cn("@container/player relative isolate outline-none", className)}
      {...props}
    >
      <OverlayContainer value={isFullscreen && root ? root : undefined}>{children}</OverlayContainer>
    </div>
  );
};
