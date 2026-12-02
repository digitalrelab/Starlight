import { isPlaying, onPlaybackChange, setPlaying } from "#motion/playback.ts";

const MOTIONS = {
  album: () => import("#motion/album.ts"),
  dots: () => import("#motion/dots.ts"),
  film: () => import("#motion/film.ts"),
};

export type Motion = keyof typeof MOTIONS;

const isMotion = (name: string | undefined): name is Motion => name !== undefined && name in MOTIONS;

const load = async (canvas: HTMLCanvasElement) => {
  const { motion } = canvas.dataset;
  if (!isMotion(motion)) return;
  const { mount } = await MOTIONS[motion]();
  return mount(canvas);
};

const observe = <T extends Element>(
  selector: string,
  options: IntersectionObserverInit,
  onSeen: (element: T) => void,
) => {
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      onSeen(target as T);
    }
  }, options);
  for (const element of document.querySelectorAll(selector)) observer.observe(element);
};

const start = () => {
  observe<HTMLCanvasElement>("canvas[data-motion]", { rootMargin: "50%" }, (canvas) => void load(canvas));
};

observe<HTMLElement>("[data-reveal]", { rootMargin: "0px 0px -6%" }, (element) => {
  element.dataset["reveal"] = "seen";
});

for (const toggle of document.querySelectorAll<HTMLButtonElement>("[data-playback]")) {
  const update = () => {
    toggle.setAttribute("aria-pressed", String(!isPlaying()));
    document.documentElement.dataset["paused"] = String(!isPlaying());
  };
  toggle.addEventListener("click", () => setPlaying(!isPlaying()));
  onPlaybackChange(update);
  update();
}

if (document.readyState === "complete") start();
else addEventListener("load", start);
