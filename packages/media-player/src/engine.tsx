import { useStore } from "@starlight/store";
import { type ShortcutBinding, useFullscreenElement, useShortcuts } from "@starlight/ui";
import { type ComponentProps, createContext, use, useEffect, useState } from "react";
import { type Acknowledgement, createEcho } from "./echo.tsx";
import {
  claimPlayback,
  levelOf,
  play,
  seekBy,
  setVolume,
  toggle,
  toggleMute,
  useMediaSnapshot,
} from "./media.ts";
import { PositionsContext } from "./positions.tsx";
import { applySettings, type PlayerSettings, type PlayerSettingsStore, recordSettings } from "./settings.ts";
import { isOccupied, statusOf } from "./status.ts";

const SEEK_STEP = 5;
const VOLUME_STEP = 0.1;

const useFullscreen = () => {
  const [frame, setFrame] = useState<HTMLElement | null>(null);
  const isFullscreen = useFullscreenElement() === frame;
  const toggleFullscreen = () => {
    const toggled = isFullscreen ? document.exitFullscreen() : frame?.requestFullscreen();
    toggled?.catch(() => {});
  };
  return { setFrame, isFullscreen, toggleFullscreen };
};

const useIsOnScreen = (element: Element | null) => {
  const [isOnScreen, setIsOnScreen] = useState(false);
  useEffect(() => {
    if (!element) return;
    const observer = new IntersectionObserver((entries) =>
      setIsOnScreen(entries.at(-1)?.isIntersecting ?? false),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return isOnScreen;
};

export interface EngineOptions {
  readonly src: string;
  readonly autoPlay: boolean;
  readonly hasPageShortcuts: boolean;
  readonly compact: boolean;
  readonly settings: PlayerSettingsStore;
  readonly onKey: () => void;
}

export const usePlayerEngine = ({
  src,
  autoPlay,
  hasPageShortcuts,
  compact,
  settings,
  onKey,
}: EngineOptions) => {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [media, setMedia] = useState<HTMLMediaElement | null>(null);
  const [echo] = useState(createEcho);
  const positions = use(PositionsContext);
  const state = useMediaSnapshot(media);
  const isOnScreen = useIsOnScreen(root);
  const { setFrame, isFullscreen, toggleFullscreen } = useFullscreen();
  const status = statusOf(state);
  const isVideo = media instanceof HTMLVideoElement;

  const acknowledge = (acknowledgement: Acknowledgement) => {
    if (!isOccupied(status)) echo.acknowledge(acknowledgement);
  };

  const attachMedia = (node: HTMLMediaElement | null) => {
    setMedia(node);
    if (!node) return;
    applySettings(node, settings.get());
    positions?.restore(node);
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

  useEffect(() => (media ? positions?.track(media) : undefined), [media, positions]);

  useEffect(() => (media && !state.paused ? claimPlayback(media) : undefined), [media, state.paused]);

  useEffect(() => {
    if (state.failed && !state.paused) media?.pause();
  }, [media, state.failed, state.paused]);

  return {
    src,
    media,
    state,
    status,
    setFrame,
    setRoot,
    attachMedia,
    togglePlayback,
    echo,
    settings,
    isVideo,
    isOnScreen,
    isFullscreen,
    toggleFullscreen,
    hasPageShortcuts,
    compact,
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
  return useStore(settings, (current) => current[key]);
};

export const PlayerFrame = ({
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "ref" | "tabIndex">) => {
  const { setFrame, setRoot, hasPageShortcuts } = usePlayer();
  return (
    <div ref={setFrame} className={className}>
      <div
        ref={setRoot}
        tabIndex={hasPageShortcuts ? undefined : -1}
        className="@container/player relative isolate size-full outline-none"
        {...props}
      >
        {children}
      </div>
    </div>
  );
};
