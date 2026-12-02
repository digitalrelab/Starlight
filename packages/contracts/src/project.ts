import { Schema } from "effect";
import { AvatarColor, AvatarSymbol } from "./avatar.ts";
import { EntryRef, ProjectId } from "./ids.ts";

export const ProjectFolder = Schema.Struct({ ref: EntryRef, name: Schema.String });
export type ProjectFolder = typeof ProjectFolder.Type;

export const ProjectIcon = Schema.Struct({
  symbol: Schema.NullOr(AvatarSymbol),
  color: Schema.NullOr(AvatarColor),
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
