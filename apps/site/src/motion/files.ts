import { isPlaying, onPlaybackChange } from "#motion/playback.ts";

const STORY_MS = 6500;
const PLACEHOLDER = "Ask anything about your files";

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
  let hovering = false;
  let visible = false;

  const held = () => hovering || !visible || !isPlaying() || document.hidden;
  const syncHeld = () => section.toggleAttribute("data-held", held());

  const relative = (element: Element): Box => {
    const box = element.getBoundingClientRect();
    const origin = wall.getBoundingClientRect();
    return { left: box.left - origin.left, top: box.top - origin.top, width: box.width, height: box.height };
  };

  const visibleArea = () => {
    const box = wall.getBoundingClientRect();
    const top = Math.max(0, -box.top);
    const bottom = Math.min(box.height, innerHeight - box.top);
    return bottom - top > 200 ? { top, height: bottom - top } : { top: 0, height: box.height };
  };

  const reset = () => {
    stage.replaceChildren();
    section.removeAttribute("data-busy");
    bar.removeAttribute("data-ready");
    for (const tile of wall.querySelectorAll<HTMLElement>(".files-tile")) {
      for (const name of ["data-pick", "data-gone", "data-on", "data-landed"]) tile.removeAttribute(name);
    }
  };

  const select = (index: number) => {
    current = index;
    for (const [position, { chip }] of stories.entries()) {
      chip.setAttribute("aria-pressed", "false");
      chip.style.setProperty("--duration", `${STORY_MS}ms`);
      if (position === index) {
        void chip.offsetWidth;
        chip.setAttribute("aria-pressed", "true");
      }
    }
    reset();
    typed.classList.remove("text-subtle");
    typed.textContent = "";
  };

  const show = (index: number) => {
    token += 1;
    const story = stories[index];
    if (!story) return;
    select(index);
    typed.textContent = story.prompt;
    story.tile.toggleAttribute("data-on", true);
    story.tile.toggleAttribute("data-landed", true);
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

  const tell = async (story: Story, wait: (ms: number) => Promise<void>) => {
    await wait(250);
    for (const character of story.prompt) {
      typed.textContent += character;
      await wait(18 + Math.random() * 20);
    }
    bar.toggleAttribute("data-ready", true);
    await wait(250);

    section.toggleAttribute("data-busy", true);
    for (const pick of story.picks) pick.toggleAttribute("data-pick", true);
    await wait(700);

    const target = measureTarget(story.tile);
    const ratio = target.width / target.height;
    const area = visibleArea();
    const width = Math.min(wall.clientWidth * 0.62, (area.height - 48) * ratio);
    const height = width / ratio;
    const frame = find<HTMLElement>(story.tile, ".files-out").cloneNode(true) as HTMLElement;
    place(frame, {
      left: (wall.clientWidth - width) / 2,
      top: area.top + (area.height - height) / 2,
      width,
      height,
    });
    stage.append(frame);
    void frame.offsetWidth;

    const slots = [...frame.querySelectorAll(".files-slot")].map(relative);
    const clones = story.picks.map((pick, index) => {
      const image = find<HTMLImageElement>(pick, "img");
      const clone = image.cloneNode() as HTMLImageElement;
      clone.loading = "eager";
      clone.classList.add("files-clone");
      place(clone, relative(image));
      stage.append(clone);
      pick.toggleAttribute("data-gone", true);
      const slot = slots[index];
      if (slot) {
        setTimeout(
          () => {
            place(clone, slot);
            clone.style.borderRadius = "0.5rem";
          },
          30 + index * 50,
        );
      }
      return clone;
    });
    await wait(800);

    frame.toggleAttribute("data-open", true);
    await wait(350);
    frame.toggleAttribute("data-placed", true);
    for (const clone of clones) clone.remove();
    await wait(1300);

    story.tile.toggleAttribute("data-on", true);
    frame.style.borderRadius = "0.75rem";
    place(frame, target);
    await wait(650);
    frame.remove();

    for (const pick of story.picks) pick.removeAttribute("data-gone");
    for (const pick of story.picks) pick.removeAttribute("data-pick");
    section.removeAttribute("data-busy");
    story.tile.toggleAttribute("data-landed", true);
    await wait(1500);
  };

  const play = async (start: number) => {
    token += 1;
    const mine = token;
    looping = mine;
    const wait = async (ms: number) => {
      for (let left = ms; left > 0;) {
        const step = Math.min(50, left);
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
  wall.addEventListener("pointerenter", () => {
    hovering = true;
    syncHeld();
  });
  wall.addEventListener("pointerleave", () => {
    hovering = false;
    syncHeld();
  });
  document.addEventListener("visibilitychange", syncHeld);
  onPlaybackChange(() => {
    syncHeld();
    if (started && isPlaying() && looping !== token) void play(current);
  });

  new IntersectionObserver(
    ([entry]) => {
      const ratio = entry?.intersectionRatio ?? 0;
      visible = ratio >= 0.35;
      syncHeld();
      if (ratio >= 0.6 && !started) begin(0);
    },
    { threshold: [0, 0.35, 0.6] },
  ).observe(wall);

  typed.textContent = PLACEHOLDER;
  syncHeld();
};

for (const section of document.querySelectorAll<HTMLElement>("[data-files]")) mount(section);
