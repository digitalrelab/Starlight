import { isPlaying, onPlaybackChange } from "#motion/playback.ts";

const BEAT_MS = { prompt: 250, send: 250, select: 700, open: 350, admire: 1300, spotlight: 2200 };
const KEYSTROKE_MS = { min: 18, jitter: 20 };
const FLY = { duration: 700, delay: 30, stagger: 50 };
const LAND_MS = 650;
const EASING = "cubic-bezier(0.65, 0, 0.2, 1)";
const START_RATIO = 0.35;
const FRAME_SHARE = { narrow: 0.9, wide: 0.62 };
const NARROW_WIDTH = 640;
const FRAME_MARGIN = 48;
const MIN_VISIBLE_HEIGHT = 200;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Shape {
  readonly box: Box;
  readonly radius: string;
}

interface Story {
  readonly chip: HTMLButtonElement;
  readonly prompt: string;
  readonly picks: readonly HTMLElement[];
  readonly tile: HTMLElement;
}

class Cancelled extends Error {}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const find = <T extends Element>(root: ParentNode, selector: string) => {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  return element;
};

const keyframe = ({ box, radius }: Shape): Keyframe => ({
  left: `${box.left}px`,
  top: `${box.top}px`,
  width: `${box.width}px`,
  height: `${box.height}px`,
  borderRadius: radius,
});

const morph = (element: HTMLElement, from: Shape, to: Shape, options: KeyframeAnimationOptions) =>
  element.animate([keyframe(from), keyframe(to)], { easing: EASING, fill: "both", ...options });

const mount = (section: HTMLElement) => {
  const wall = find<HTMLElement>(section, "[data-wall]");
  const stage = find<HTMLElement>(section, "[data-stage]");
  const typed = find<HTMLElement>(section, "[data-typed]");
  const bar = find<HTMLElement>(section, ".files-bar");
  const stories: Story[] = [...section.querySelectorAll<HTMLButtonElement>("[data-story]")].map((chip) => ({
    chip,
    prompt: chip.dataset["prompt"] ?? "",
    picks: (chip.dataset["picks"] ?? "")
      .split(" ")
      .map((name) => find<HTMLElement>(wall, `[data-file="${name}"]`)),
    tile: find<HTMLElement>(wall, `[data-output="${chip.dataset["story"]}"]`),
  }));

  let token = 0;
  let looping = 0;
  let current = 0;
  let started = false;
  let visible = false;
  const waiters = new Set<() => void>();

  const held = () => !visible || !isPlaying() || document.hidden;

  const wake = () => {
    if (held()) return;
    for (const resolve of waiters) resolve();
    waiters.clear();
  };

  const shape = (element: Element): Shape => {
    const box = element.getBoundingClientRect();
    const origin = wall.getBoundingClientRect();
    return {
      box: { left: box.left - origin.left, top: box.top - origin.top, width: box.width, height: box.height },
      radius: getComputedStyle(element).borderRadius,
    };
  };

  const visibleArea = () => {
    const box = wall.getBoundingClientRect();
    const top = Math.max(0, -box.top);
    const bottom = Math.min(box.height, innerHeight - box.top);
    return bottom - top > MIN_VISIBLE_HEIGHT ? { top, height: bottom - top } : { top: 0, height: box.height };
  };

  const select = (index: number) => {
    current = index;
    for (const [position, { chip }] of stories.entries()) {
      chip.setAttribute("aria-pressed", String(position === index));
    }
    stage.replaceChildren();
    section.removeAttribute("data-busy");
    section.removeAttribute("data-spotlight");
    bar.removeAttribute("data-ready");
    for (const tile of wall.querySelectorAll<HTMLElement>(".files-tile")) {
      for (const name of ["data-pick", "data-gone", "data-on", "data-landed"]) tile.removeAttribute(name);
    }
    typed.classList.remove("text-subtle");
    typed.textContent = "";
  };

  const land = (story: Story) => {
    section.toggleAttribute("data-spotlight", true);
    story.tile.toggleAttribute("data-on", true);
    story.tile.toggleAttribute("data-landed", true);
  };

  const show = (index: number) => {
    token += 1;
    const story = stories[index];
    if (!story) return;
    select(index);
    typed.textContent = story.prompt;
    land(story);
  };

  const measureTarget = (tile: HTMLElement) => {
    wall.toggleAttribute("data-measure", true);
    tile.toggleAttribute("data-on", true);
    const target = shape(find(tile, ".files-art"));
    tile.removeAttribute("data-on");
    void wall.offsetWidth;
    wall.removeAttribute("data-measure");
    return target;
  };

  const openFrame = (story: Story, target: Shape) => {
    const ratio = target.box.width / target.box.height;
    const area = visibleArea();
    const share = wall.clientWidth < NARROW_WIDTH ? FRAME_SHARE.narrow : FRAME_SHARE.wide;
    const width = Math.min(wall.clientWidth * share, (area.height - FRAME_MARGIN) * ratio);
    const height = width / ratio;
    const frame = find<HTMLElement>(story.tile, ".files-out").cloneNode(true) as HTMLElement;
    Object.assign(frame.style, {
      left: `${(wall.clientWidth - width) / 2}px`,
      top: `${area.top + (area.height - height) / 2}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    stage.append(frame);
    return frame;
  };

  const fly = (story: Story, frame: HTMLElement) => {
    const slots = [...frame.querySelectorAll(".files-slot")].map(shape);
    return story.picks.map((pick, index) => {
      const image = find<HTMLImageElement>(pick, "img");
      const clone = image.cloneNode() as HTMLImageElement;
      clone.loading = "eager";
      clone.classList.add("files-clone");
      const from = shape(image);
      stage.append(clone);
      pick.toggleAttribute("data-gone", true);
      morph(clone, from, slots[index] ?? from, {
        duration: FLY.duration,
        delay: FLY.delay + index * FLY.stagger,
      });
      return clone;
    });
  };

  const tell = async (story: Story, wait: (ms: number) => Promise<void>) => {
    await wait(BEAT_MS.prompt);
    for (const character of story.prompt) {
      typed.textContent += character;
      await wait(KEYSTROKE_MS.min + Math.random() * KEYSTROKE_MS.jitter);
    }
    bar.toggleAttribute("data-ready", true);
    await wait(BEAT_MS.send);

    section.toggleAttribute("data-busy", true);
    for (const pick of story.picks) pick.toggleAttribute("data-pick", true);
    await wait(BEAT_MS.select);

    const target = measureTarget(story.tile);
    const frame = openFrame(story, target);
    const clones = fly(story, frame);
    await wait(FLY.delay + (story.picks.length - 1) * FLY.stagger + FLY.duration);

    frame.toggleAttribute("data-open", true);
    await wait(BEAT_MS.open);
    frame.toggleAttribute("data-placed", true);
    for (const clone of clones) clone.remove();
    await wait(BEAT_MS.admire);

    story.tile.toggleAttribute("data-on", true);
    morph(frame, shape(frame), target, { duration: LAND_MS });
    await wait(LAND_MS);
    frame.remove();

    for (const pick of story.picks) {
      pick.removeAttribute("data-gone");
      pick.removeAttribute("data-pick");
    }
    section.removeAttribute("data-busy");
    land(story);
    await wait(BEAT_MS.spotlight);
  };

  const play = async (start: number) => {
    token += 1;
    const mine = token;
    looping = mine;
    const wait = async (ms: number) => {
      if (held()) await new Promise<void>((resolve) => waiters.add(resolve));
      await sleep(ms);
      if (mine !== token) throw new Cancelled();
    };
    try {
      for (let index = start; ; index = (index + 1) % stories.length) {
        const story = stories[index];
        if (!story) return;
        select(index);
        await tell(story, wait);
      }
    } catch (error) {
      if (!(error instanceof Cancelled)) throw error;
    }
  };

  const begin = (index: number) => {
    started = true;
    if (isPlaying()) void play(index);
    else show(index);
  };

  for (const [index, { chip }] of stories.entries()) {
    chip.addEventListener("click", () => begin(index));
  }
  document.addEventListener("visibilitychange", wake);
  onPlaybackChange(() => {
    if (started && isPlaying() && looping !== token) void play(current);
    wake();
  });

  new IntersectionObserver(
    ([entry]) => {
      const ratio = entry?.intersectionRatio ?? 0;
      visible = ratio > 0;
      if (ratio >= START_RATIO && !started) begin(0);
      wake();
    },
    { threshold: [0, START_RATIO] },
  ).observe(wall);
};

for (const section of document.querySelectorAll<HTMLElement>("[data-files]")) mount(section);
