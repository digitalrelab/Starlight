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
  readonly targets: ReadonlyArray<SystemTarget>;
}

const insideProject = ({ relativePath }: SystemTarget) => {
  const [, ...below] = relativePath?.split("/") ?? [];
  return below.length > 0 ? below.join("/") : null;
};

const nounOf = (targets: ReadonlyArray<SystemTarget>) => {
  if (targets.length > 1) return "items";
  return targets[0]?.kind === "directory" ? "folder" : "file";
};

export const SystemMenuItems = ({ targets }: Props) => {
  const only = targets.length === 1 ? targets[0] : undefined;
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
  const copyEntries = useCopyEntries(`Couldn’t copy the ${nounOf(targets)}`);
  const image = only?.kind === "file" && mediaKindOf(entryName(only.ref)) === "image" ? only : undefined;
  const copyEach = (noun: string, textOf: (each: SystemTarget) => string | null) => {
    const texts = targets.flatMap((each) => textOf(each) ?? []);
    void copyText(texts.join("\n"), `Couldn’t copy the ${noun}`);
  };
  return (
    <>
      <Menu.Item icon={CopyIcon} onClick={() => copyEntries(targets)}>
        Copy
      </Menu.Item>
      <Menu.Submenu>
        <Menu.SubmenuTrigger icon={ClipboardIcon}>Copy As</Menu.SubmenuTrigger>
        <Menu.Popup>
          {image ? (
            <>
              <Menu.Item icon={undefined} onClick={() => copyImage(image.ref)}>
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
          {targets.some((each) => insideProject(each) !== null) ? (
            <Menu.Item icon={undefined} onClick={() => copyEach("relative path", insideProject)}>
              Relative Path
            </Menu.Item>
          ) : null}
        </Menu.Popup>
      </Menu.Submenu>
      {only ? (
        <>
          <Menu.Separator />
          {only.kind === "file" ? (
            <Menu.Item icon={ExternalLinkIcon} onClick={() => open(only.ref)}>
              Open in Default App
            </Menu.Item>
          ) : null}
          <ShowInFileManagerItem onClick={() => show(only.ref)} />
        </>
      ) : null}
    </>
  );
};
