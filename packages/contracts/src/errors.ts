import { Schema } from "effect";
import { entryName, EntryRef, ProjectId, SourceId } from "./ids.ts";

const quoted = (name: string) => `“${name}”`;

const quotedName = (ref: EntryRef) => quoted(entryName(ref));

export class ProjectNotFound extends Schema.TaggedError<ProjectNotFound>()("ProjectNotFound", {
  projectId: ProjectId,
}) {
  override get message() {
    return "This project no longer exists.";
  }
}

export class SourceUnavailable extends Schema.TaggedError<SourceUnavailable>()("SourceUnavailable", {
  source: SourceId,
}) {
  override get message() {
    return "This location isn’t available.";
  }
}

export class OutsideProject extends Schema.TaggedError<OutsideProject>()("OutsideProject", {
  entry: EntryRef,
}) {
  override get message() {
    return `${quotedName(this.entry)} is outside this project.`;
  }
}

export class NotADirectory extends Schema.TaggedError<NotADirectory>()("NotADirectory", {
  entry: EntryRef,
}) {
  override get message() {
    return `${quotedName(this.entry)} isn’t a folder.`;
  }
}

export class NotAFile extends Schema.TaggedError<NotAFile>()("NotAFile", {
  entry: EntryRef,
}) {
  override get message() {
    return `${quotedName(this.entry)} isn’t a file.`;
  }
}

export class DirectoryMissing extends Schema.TaggedError<DirectoryMissing>()("DirectoryMissing", {
  entry: EntryRef,
  nearest: Schema.NullOr(EntryRef),
}) {
  override get message() {
    return `${quotedName(this.entry)} no longer exists.`;
  }
}

export class PathNotFound extends Schema.TaggedError<PathNotFound>()("PathNotFound", {
  path: Schema.String,
}) {
  override get message() {
    return `Not found in the project: ${this.path}`;
  }
}

export class SourceError extends Schema.TaggedError<SourceError>()("SourceError", {
  entry: EntryRef,
  reason: Schema.Literals([
    "NotFound",
    "AlreadyExists",
    "Replaced",
    "PermissionDenied",
    "ReadOnly",
    "NameTooLong",
    "DiskFull",
    "DiskFailed",
    "DifferentDisk",
    "Unknown",
  ]),
  detail: Schema.String,
}) {
  override get message() {
    const name = quotedName(this.entry);
    switch (this.reason) {
      case "NotFound":
        return `${name} no longer exists.`;
      case "AlreadyExists":
        return `${name} already exists.`;
      case "Replaced":
        return `${name} was replaced by another item.`;
      case "PermissionDenied":
        return `You don’t have permission to access ${name}.`;
      case "ReadOnly":
        return `${name} is on a read-only disk.`;
      case "NameTooLong":
        return "That name is too long.";
      case "DiskFull":
        return "There isn’t enough space on the disk.";
      case "DiskFailed":
        return "The disk stopped responding. Make sure it’s connected, then try again.";
      case "DifferentDisk":
        return `${name} can’t be moved to a different disk.`;
      case "Unknown":
        return this.detail;
    }
  }
}

export class FolderInUse extends Schema.TaggedError<FolderInUse>()("FolderInUse", {
  folder: EntryRef,
  projectName: Schema.String,
}) {
  override get message() {
    return `${quotedName(this.folder)} is already used by ${quoted(this.projectName)}.`;
  }
}

export const ProjectFolderError = Schema.Union([SourceUnavailable, NotADirectory, SourceError, FolderInUse]);
export type ProjectFolderError = typeof ProjectFolderError.Type;

export const DirectoryError = Schema.Union([
  ProjectNotFound,
  SourceUnavailable,
  OutsideProject,
  DirectoryMissing,
  SourceError,
]);
export type DirectoryError = typeof DirectoryError.Type;

export class VersionConflict extends Schema.TaggedError<VersionConflict>()("VersionConflict", {
  entry: EntryRef,
}) {
  override get message() {
    return `${quotedName(this.entry)} changed on disk since it was opened.`;
  }
}

export const EntryError = Schema.Union([ProjectNotFound, SourceUnavailable, OutsideProject, SourceError]);
export type EntryError = typeof EntryError.Type;

export const FileError = Schema.Union([...EntryError.members, NotAFile]);
export type FileError = typeof FileError.Type;

export const WriteError = Schema.Union([...FileError.members, VersionConflict]);
export type WriteError = typeof WriteError.Type;

export const ImportError = Schema.Union([...DirectoryError.members, NotAFile]);
export type ImportError = typeof ImportError.Type;

export class InvalidName extends Schema.TaggedError<InvalidName>()("InvalidName", {
  name: Schema.String,
}) {
  override get message() {
    return `${quoted(this.name)} isn’t a valid name.`;
  }
}

export const NamingError = Schema.Union([...DirectoryError.members, InvalidName]);
export type NamingError = typeof NamingError.Type;

export class InvalidMove extends Schema.TaggedError<InvalidMove>()("InvalidMove", {
  entry: EntryRef,
  into: EntryRef,
}) {
  override get message() {
    return `${quotedName(this.entry)} can’t be moved into ${quotedName(this.into)}.`;
  }
}

export const MoveError = Schema.Union([...NamingError.members, InvalidMove]);
export type MoveError = typeof MoveError.Type;

export class SetupFailed extends Schema.TaggedError<SetupFailed>()("SetupFailed", {
  reason: Schema.String,
}) {
  override get message() {
    return this.reason;
  }
}
