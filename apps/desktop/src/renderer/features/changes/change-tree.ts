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

export const toLeaf = (change: RepositoryChange, name = change.path): ChangeLeaf => ({
  _tag: "Change",
  name,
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
  const groups = Map.groupBy(changes, ({ path }) => {
    const end = path.indexOf("/", parent.length);
    return end < 0 ? null : path.slice(0, end);
  });
  const folders = Array.from(groups).flatMap(([path, inside]) =>
    path === null ? [] : [folderOf(path.slice(parent.length), path, inside)],
  );
  const leaves = (groups.get(null) ?? []).map((change) => toLeaf(change, change.path.slice(parent.length)));
  return [...folders, ...leaves];
};

export const treeOf = (changes: ReadonlyArray<RepositoryChange>): ChangeTree => {
  const groups = Map.groupBy(changes, ({ type }) => type === "conflicted");
  const others = treeIn("", groups.get(false) ?? []);
  const children = groups.get(true)?.map((change) => toLeaf(change));
  if (!children) return others;
  return [
    { _tag: "Folder", name: "Conflicts", path: CONFLICTS, total: children.length, children },
    ...others,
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
