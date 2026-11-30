import type { RepositoryChange } from "@starlight/client";

export const CONFLICTS = "";

interface ChangeLeaf {
  readonly _tag: "Change";
  readonly name: string;
  readonly change: RepositoryChange;
}

interface ChangeFolder {
  readonly _tag: "Folder";
  readonly name: string;
  readonly path: string;
  readonly total: number;
  readonly children: ChangeTree;
}

export type ChangeTree = ReadonlyArray<ChangeLeaf | ChangeFolder>;

export type ChangeRow =
  | (ChangeLeaf & { readonly depth: number })
  | (ChangeFolder & { readonly depth: number; readonly open: boolean });

export const toLeaf = (change: RepositoryChange): ChangeLeaf => ({
  _tag: "Change",
  name: change.path,
  change,
});

const folderOf = (name: string, path: string, changes: ReadonlyArray<RepositoryChange>): ChangeFolder => {
  const children = treeIn(`${path}/`, changes);
  const [only] = children;
  return only?._tag === "Folder" && children.length === 1
    ? { ...only, name: `${name}/${only.name}` }
    : { _tag: "Folder", name, path, total: changes.length, children };
};

const treeIn = (parent: string, changes: ReadonlyArray<RepositoryChange>): ChangeTree => {
  const inFolders = new Map<string, Array<RepositoryChange>>();
  const leaves: Array<ChangeLeaf> = [];
  for (const change of changes) {
    const end = change.path.indexOf("/", parent.length);
    if (end < 0) {
      leaves.push({ ...toLeaf(change), name: change.path.slice(parent.length) });
      continue;
    }
    const folder = change.path.slice(0, end);
    const siblings = inFolders.get(folder);
    if (siblings) siblings.push(change);
    else inFolders.set(folder, [change]);
  }
  const folders = Array.from(inFolders, ([path, inside]) =>
    folderOf(path.slice(parent.length), path, inside),
  );
  return [...folders, ...leaves];
};

export const treeOf = (changes: ReadonlyArray<RepositoryChange>): ChangeTree => {
  const conflicts = changes.filter(({ type }) => type === "conflicted");
  if (conflicts.length === 0) return treeIn("", changes);
  const others = changes.filter(({ type }) => type !== "conflicted");
  return [
    {
      _tag: "Folder",
      name: "Conflicts",
      path: CONFLICTS,
      total: conflicts.length,
      children: conflicts.map(toLeaf),
    },
    ...treeIn("", others),
  ];
};

export const changesIn = (tree: ChangeTree): ReadonlyArray<RepositoryChange> =>
  tree.flatMap((node) => (node._tag === "Folder" ? changesIn(node.children) : [node.change]));

export const rowsIn = (
  tree: ChangeTree,
  isOpen: (folder: string) => boolean,
  depth = 0,
): ReadonlyArray<ChangeRow> =>
  tree.flatMap((node): ReadonlyArray<ChangeRow> => {
    if (node._tag === "Change") return [{ ...node, depth }];
    const open = isOpen(node.path);
    return [{ ...node, depth, open }, ...(open ? rowsIn(node.children, isOpen, depth + 1) : [])];
  });

export const foldersAbove = (tree: ChangeTree, path: string): ReadonlyArray<string> => {
  for (const node of tree) {
    if (node._tag === "Change") continue;
    if (node.children.some((child) => child._tag === "Change" && child.change.path === path))
      return [node.path];
    const inside = foldersAbove(node.children, path);
    if (inside.length > 0) return [node.path, ...inside];
  }
  return [];
};
