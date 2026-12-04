import { isPlaying, onPlaybackChange } from "#motion/playback.ts";

const BEAT_MS = {
  prompt: 250,
  send: 250,
  select: 700,
  fly: 800,
  open: 350,
  admire: 1300,
  land: 650,
  spotlight: 2200,
};
const KEYSTROKE_MS = { min: 18, jitter: 20 };
const FLY_DELAY_MS = { first: 30, stagger: 50 };
const TICK_MS = 50;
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

const place = (element: HTMLElement, box: Box) => {
  element.style.left = `${box.left}px`;
  element.style.top = `${box.top}px`;
  element.style.width = `${box.width}px`;
  element.style.height = `${box.height}px`;
};

const radius = (element: Element) => getComputedStyle(element).borderRadius;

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

  const held = () => !visible || !isPlaying() || document.hidden;

  const relative = (element: Element): Box => {
    const box = element.getBoundingClientRect();
    const origin = wall.getBoundingClientRect();
    return { left: box.left - origin.left, top: box.top - origin.top, width: box.width, height: box.height };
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
    const target = relative(find(tile, ".files-out"));
    tile.removeAttribute("data-on");
    void wall.offsetWidth;
    wall.removeAttribute("data-measure");
    return target;
  };

  const openFrame = (story: Story, target: Box) => {
    const ratio = target.width / target.height;
    const area = visibleArea();
    const share = wall.clientWidth < NARROW_WIDTH ? FRAME_SHARE.narrow : FRAME_SHARE.wide;
    const width = Math.min(wall.clientWidth * share, (area.height - FRAME_MARGIN) * ratio);
    const height = width / ratio;
    const frame = find<HTMLElement>(story.tile, ".files-out").cloneNode(true) as HTMLElement;
    place(frame, {
      left: (wall.clientWidth - width) / 2,
      top: area.top + (area.height - height) / 2,
      width,
      height,
    });
    stage.append(frame);
    return frame;
  };

  const fly = (story: Story, frame: HTMLElement) => {
    const slots = [...frame.querySelectorAll(".files-slot")].map((slot) => ({
      box: relative(slot),
      radius: radius(slot),
    }));
    return story.picks.map((pick, index) => {
      const image = find<HTMLImageElement>(pick, "img");
      const clone = image.cloneNode() as HTMLImageElement;
      clone.loading = "eager";
      clone.classList.add("files-clone");
      place(clone, relative(image));
      clone.style.borderRadius = radius(image);
      stage.append(clone);
      pick.toggleAttribute("data-gone", true);
      const slot = slots[index];
      if (slot) {
        setTimeout(
          () => {
            place(clone, slot.box);
            clone.style.borderRadius = slot.radius;
          },
          FLY_DELAY_MS.first + index * FLY_DELAY_MS.stagger,
        );
      }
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
    await wait(BEAT_MS.fly);

    frame.toggleAttribute("data-open", true);
    await wait(BEAT_MS.open);
    frame.toggleAttribute("data-placed", true);
    for (const clone of clones) clone.remove();
    await wait(BEAT_MS.admire);

    story.tile.toggleAttribute("data-on", true);
    frame.style.borderRadius = radius(find(story.tile, ".files-art"));
    place(frame, target);
    await wait(BEAT_MS.land);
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
      for (let left = ms; left > 0;) {
        const step = Math.min(TICK_MS, left);
        await sleep(step);
        if (mine !== token) throw new Cancelled();
        if (!held()) left -= step;
      }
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
  onPlaybackChange(() => {
    if (started && isPlaying() && looping !== token) void play(current);
  });

  new IntersectionObserver(
    ([entry]) => {
      const ratio = entry?.intersectionRatio ?? 0;
      visible = ratio > 0;
      if (ratio >= START_RATIO && !started) begin(0);
    },
    { threshold: [0, START_RATIO] },
  ).observe(wall);
};

for (const section of document.querySelectorAll<HTMLElement>("[data-files]")) mount(section);
