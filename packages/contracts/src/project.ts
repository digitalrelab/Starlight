import { Schema } from "effect";
import { EntryRef, ProjectId } from "./ids.ts";

export const Mount = Schema.Struct({ root: EntryRef, name: Schema.String });
export type Mount = typeof Mount.Type;

const ProjectColor = Schema.Literals([
  "red",
  "orange",
  "amber",
  "green",
  "teal",
  "cyan",
  "blue",
  "indigo",
  "purple",
  "pink",
]);

const SINGLE_EMOJI = /^\p{RGI_Emoji}$/v;

const ICON_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const ProjectSymbol = Schema.TaggedUnion({
  Emoji: {
    emoji: Schema.String.check(
      Schema.makeFilter((emoji) => SINGLE_EMOJI.test(emoji) || "Must be a single emoji"),
    ),
  },
  Icon: { name: Schema.String.check(Schema.isPattern(ICON_NAME)) },
});

export const ProjectIcon = Schema.Struct({
  symbol: Schema.NullOr(ProjectSymbol),
  color: Schema.NullOr(ProjectColor),
});
export type ProjectIcon = typeof ProjectIcon.Type;

export const DEFAULT_PROJECT_ICON: ProjectIcon = { symbol: null, color: null };

export const Project = Schema.Struct({
  id: ProjectId,
  name: Schema.String,
  icon: ProjectIcon,
  createdAt: Schema.Number,
  mounts: Schema.Array(Mount),
});
export type Project = typeof Project.Type;

export const hasOneFolder = ({ mounts }: Project) => mounts.length === 1;

export const mountNameOf = (project: Project, mount: Mount) =>
  hasOneFolder(project) ? project.name : mount.name;
