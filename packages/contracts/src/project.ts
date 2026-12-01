import { Schema } from "effect";
import { EntryRef, ProjectId } from "./ids.ts";

export const ProjectFolder = Schema.Struct({ ref: EntryRef, name: Schema.String });
export type ProjectFolder = typeof ProjectFolder.Type;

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
  folder: ProjectFolder,
});
export type Project = typeof Project.Type;

export const NewProject = Schema.Struct({
  id: ProjectId,
  name: Schema.NonEmptyString,
  icon: ProjectIcon,
  folder: EntryRef,
});
export type NewProject = typeof NewProject.Type;
