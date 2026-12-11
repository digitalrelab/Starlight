import { type Entry, entryName, mediaKindOf } from "@starlight/client";
import { CopyIcon, ExternalLinkIcon } from "@starlight/icons";
import { addToast, Menu } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { copyText } from "#renderer/lib/clipboard.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { ShowInFileManagerItem, useShowInFileManager } from "#renderer/lib/file-manager.tsx";

export interface SystemTarget extends Pick<Entry, "ref" | "kind"> {
  readonly relativePath: string | null;
}

interface Props {
  readonly target: SystemTarget;
  readonly readTargets?: () => ReadonlyArray<SystemTarget>;
}

const copied = (failure: string) => ({ onSuccess: () => addToast({ title: "Copied" }), meta: { failure } });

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
  const entryLabel = target.kind === "directory" ? "Folder" : "File";
  const { mutate: copyEntries } = useMutation({
    ...mutations.copyEntries(),
    ...copied(`Couldn’t copy the ${entryLabel.toLowerCase()}`),
  });
  const readAll = () => {
    const [first = target, ...rest] = readTargets?.() ?? [];
    return [first, ...rest] as const;
  };
  const copyFiles = () => {
    const [first, ...rest] = readAll();
    copyEntries([first.ref, ...rest.map(({ ref }) => ref)]);
  };
  const copyEach = (noun: string, textOf: (each: SystemTarget) => string | null) => {
    const texts = readAll().flatMap((each) => textOf(each) ?? []);
    void copyText(texts.join("\n"), `Couldn’t copy the ${noun}`);
  };
  return (
    <>
      {target.kind === "file" ? (
        <Menu.Item icon={ExternalLinkIcon} onClick={() => open(target.ref)}>
          Open in Default App
        </Menu.Item>
      ) : null}
      <ShowInFileManagerItem onClick={() => show(target.ref)} />
      <Menu.Submenu>
        <Menu.SubmenuTrigger icon={CopyIcon}>Copy</Menu.SubmenuTrigger>
        <Menu.Popup>
          <Menu.Item icon={undefined} onClick={copyFiles}>
            {entryLabel}
          </Menu.Item>
          {target.kind === "file" && mediaKindOf(entryName(target.ref)) === "image" ? (
            <Menu.Item icon={undefined} onClick={() => copyImage(target.ref)}>
              Image
            </Menu.Item>
          ) : null}
          <Menu.Separator />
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
    </>
  );
};
