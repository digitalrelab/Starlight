import { type Entry, entryName, mediaKindOf } from "@starlight/client";
import { ClipboardIcon, CopyIcon, ExternalLinkIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { copied, copyText } from "#renderer/lib/clipboard.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { ShowInFileManagerItem, useShowInFileManager } from "#renderer/lib/file-manager.tsx";
import { useCopyEntries } from "./copy-entries.ts";

export interface SystemTarget extends Pick<Entry, "ref" | "kind"> {
  readonly relativePath: string | null;
}

interface Props {
  readonly target: SystemTarget;
  readonly readTargets?: () => ReadonlyArray<SystemTarget>;
}

const insideProject = ({ relativePath }: SystemTarget) => {
  const [, ...below] = relativePath?.split("/") ?? [];
  return below.length > 0 ? below.join("/") : null;
};

export const SystemMenuItems = ({ target, readTargets }: Props) => {
  const { mutations } = useStarlight();
  const { mutate: open } = useMutation({
    ...mutations.openInDefaultApp(),
    meta: { failure: "Couldn’t open the file" },
  });
  const show = useShowInFileManager();
  const { mutate: copyImage } = useMutation({
    ...mutations.copyImage(),
    ...copied("Couldn’t copy the image"),
  });
  const copyEntries = useCopyEntries(`Couldn’t copy the ${target.kind === "directory" ? "folder" : "file"}`);
  const isImage = target.kind === "file" && mediaKindOf(entryName(target.ref)) === "image";
  const readAll = () => {
    const targets = readTargets?.() ?? [];
    return targets.length > 0 ? targets : [target];
  };
  const copyEach = (noun: string, textOf: (each: SystemTarget) => string | null) => {
    const texts = readAll().flatMap((each) => textOf(each) ?? []);
    void copyText(texts.join("\n"), `Couldn’t copy the ${noun}`);
  };
  return (
    <>
      <Menu.Item icon={CopyIcon} onClick={() => copyEntries(readAll())}>
        Copy
      </Menu.Item>
      <Menu.Submenu>
        <Menu.SubmenuTrigger icon={ClipboardIcon}>Copy As</Menu.SubmenuTrigger>
        <Menu.Popup>
          {isImage ? (
            <>
              <Menu.Item icon={undefined} onClick={() => copyImage(target.ref)}>
                Image
              </Menu.Item>
              <Menu.Separator />
            </>
          ) : null}
          <Menu.Item icon={undefined} onClick={() => copyEach("name", ({ ref }) => entryName(ref))}>
            Name
          </Menu.Item>
          <Menu.Item icon={undefined} onClick={() => copyEach("path", ({ ref }) => ref.id)}>
            Path
          </Menu.Item>
          {insideProject(target) === null ? null : (
            <Menu.Item icon={undefined} onClick={() => copyEach("relative path", insideProject)}>
              Relative Path
            </Menu.Item>
          )}
        </Menu.Popup>
      </Menu.Submenu>
      <Menu.Separator />
      {target.kind === "file" ? (
        <Menu.Item icon={ExternalLinkIcon} onClick={() => open(target.ref)}>
          Open in Default App
        </Menu.Item>
      ) : null}
      <ShowInFileManagerItem onClick={() => show(target.ref)} />
    </>
  );
};
