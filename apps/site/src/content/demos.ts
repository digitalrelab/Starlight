import type { FileKind } from "#content/files.ts";
import type { ResultName } from "#results/results.ts";

export type Agent = "Claude" | "Codex";

export interface Mention {
  readonly kind: FileKind;
  readonly name: string;
}

export interface Demo {
  readonly result: ResultName;
  readonly label: string;
  readonly title: string;
  readonly branch: string;
  readonly age: string;
  readonly agent: Agent;
  readonly prompt: ReadonlyArray<string | Mention>;
  readonly steps: string;
  readonly subagents: ReadonlyArray<string>;
  readonly reply: string;
  readonly alt: string;
  readonly files: number;
  readonly added: number;
  readonly removed: number;
}

export const DEMOS: ReadonlyArray<Demo> = [
  {
    result: "album",
    label: "Playable album",
    title: "Playable album world",
    branch: "album-world",
    age: "now",
    agent: "Claude",
    prompt: [
      "Turn ",
      { kind: "image", name: "cover.png" },
      " and ",
      { kind: "folder", name: "Stems" },
      " into a world people can touch and play. It should feel like the tide.",
    ],
    steps: "12 edits, 4 commands, 6 lookups",
    subagents: ["Simulate the water", "Turn touch into music", "Tune it for phones"],
    reply:
      "Your album is now a place people can play. The water moves with them, and every touch sends out a wave and a note.",
    alt: "The album Tidal as colorful waves of light",
    files: 14,
    added: 2318,
    removed: 41,
  },
  {
    result: "poster",
    label: "Custom tool",
    title: "My own poster machine",
    branch: "poster-machine",
    age: "4m",
    agent: "Codex",
    prompt: [
      "Build me my own poster machine, with the print texture from ",
      { kind: "image", name: "riso-study.png" },
      " and controls I can play with.",
    ],
    steps: "8 edits, 3 commands, 2 lookups",
    subagents: ["Build the halftone engine", "Design the controls"],
    reply:
      "You have your own poster machine. Change the dots, angle, light and ink, and the poster redraws as you go.",
    alt: "A halftone poster of a sun setting over water",
    files: 9,
    added: 1146,
    removed: 18,
  },
  {
    result: "film",
    label: "Film launch",
    title: "Halcyon launch site",
    branch: "launch-site",
    age: "12m",
    agent: "Claude",
    prompt: [
      "Read ",
      { kind: "markdown", name: "treatment.md" },
      ", study the light in ",
      { kind: "folder", name: "Stills" },
      " and build a launch site where people control the sunrise.",
    ],
    steps: "16 edits, 5 commands, 9 lookups",
    subagents: ["Study the light in the stills", "Build the landscape", "Write the film’s story"],
    reply:
      "The first scene is ready. Visitors control the sunrise, and the sky, mountains and light all change with it.",
    alt: "The film Halcyon’s title over mountains at sunrise",
    files: 21,
    added: 3072,
    removed: 64,
  },
];
