const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const listeners = new Set<() => void>();

let playing = !reducedMotion.matches;

export const isPlaying = () => playing;

export const setPlaying = (next: boolean) => {
  playing = next;
  for (const listener of listeners) listener();
};

export const onPlaybackChange = (listener: () => void) => listeners.add(listener);

reducedMotion.addEventListener("change", () => setPlaying(!reducedMotion.matches));
