import { fileKindOf } from "@starlight/client";
import { well } from "#renderer/features/agent/well.ts";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { reveal } from "#renderer/lib/hidden-characters.ts";

const ICON_SIZE = 20;

const FileRow = ({ path }: { readonly path: string }) => {
  const nameStart = path.lastIndexOf("/") + 1;
  const name = path.slice(nameStart);
  return (
    <li className="flex items-center gap-3 border-default px-3 py-2 not-first:border-t">
      <KindIcon kind={fileKindOf(name)} size={ICON_SIZE} />
      <div className="flex min-w-0 flex-col wrap-anywhere">
        <span>{reveal(name)}</span>
        <span className="text-subtle">{reveal(path.slice(0, nameStart))}</span>
      </div>
    </li>
  );
};

export const FileList = ({ files }: { readonly files: ReadonlyArray<string> }) => (
  <ul className={well}>
    {files.map((path) => (
      <FileRow key={path} path={path} />
    ))}
  </ul>
);
