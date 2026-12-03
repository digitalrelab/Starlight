import { type Entry, entryName } from "@starlight/client";
import { CopyIcon, ExternalLinkIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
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
  const copyEach = (noun: string, pathOf: (each: SystemTarget) => string | null) => {
    const paths = (readTargets?.() ?? [target]).flatMap((each) => pathOf(each) ?? []);
    void copyText(paths.join("\n"), `Couldn’t copy the ${noun}`);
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
