import {
  DirectoryMissing,
  type Entry,
  type EntryRef,
  entryKey,
  entryReference,
  hasOneFolder,
} from "@starlight/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  type ErrorComponentProps,
  Navigate,
  redirect,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { DirectoryBreadcrumbs } from "#renderer/features/browser/directory-breadcrumbs.tsx";
import {
  directoryKey,
  parseDirectorySearch,
  toDirectory,
  toDirectorySearch,
  toFile,
  toFileSearch,
} from "#renderer/features/navigation/directory-search.ts";
import { directoryLink } from "#renderer/features/navigation/entry-links.ts";
import { folderNameOf } from "#renderer/features/navigation/folder-names.ts";
import { DirectoryView } from "#renderer/features/browser/directory-view.tsx";
import { layoutPreference } from "#renderer/features/browser/layout-preference.ts";
import { LayoutSwitcher } from "#renderer/features/browser/layout-switcher.tsx";
import { useListedEntries } from "#renderer/features/browser/listed-entries.ts";
import { SortMenu } from "#renderer/features/browser/sort-controls.tsx";
import { layouts } from "#renderer/features/browser/layouts/registry.ts";
import { DragLayer } from "#renderer/features/browser/moving/drag-layer.tsx";
import { PanelView } from "#renderer/features/browser/panel/panel-view.tsx";
import { useFoldersAhead } from "#renderer/features/browser/use-folders-ahead.ts";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { PageError } from "#renderer/features/shell/page-error.tsx";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { FileViewer } from "#renderer/features/viewer/file-viewer.tsx";
import { AddMountButton } from "#renderer/features/projects/add-mount-button.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { useStore } from "#renderer/lib/store.ts";

export const Route = createFileRoute("/_app/p/$projectId/")({
  validateSearch: parseDirectorySearch,
  loaderDeps: ({ search }) => ({ directory: toDirectory(search) }),
  loader: async ({ context, params, deps }) => {
    const { queryClient, queries } = context;
    if (
      !deps.directory &&
      hasOneFolder(await queryClient.ensureQueryData(queries.project(params.projectId)))
    ) {
      const topLevel = queries.entries(params.projectId, null);
      const { entries } = await queryClient.fetchQuery({ ...topLevel, staleTime: 0 });
      const root = entries.find(({ kind }) => kind === "directory");
      if (root) throw redirect({ ...directoryLink(params.projectId, root.ref), replace: true });
    }
    await Promise.all([
      queryClient.ensureQueryData(queries.entries(params.projectId, deps.directory)),
      layouts[layoutPreference(params.projectId).get()].preload?.(context, params.projectId, deps.directory),
    ]);
  },
  component: Browser,
  errorComponent: BrowserError,
});

function Browser() {
  const { projectId } = Route.useParams();
  const { directory } = Route.useLoaderDeps();
  const file = toFile(Route.useSearch());
  const navigate = Route.useNavigate();
  const router = useRouter();
  const composing = useRouterState({ select: ({ location }) => location.state.composing });
  const { queries, subscriptions } = useStarlight();
  const { data: project } = useSuspenseQuery(queries.project(projectId));
  const { data: listing, error, isFetching } = useSuspenseQuery(queries.entries(projectId, directory));
  const trail = listing.trail.map((crumb) => ({ ...crumb, name: folderNameOf(project, crumb) }));
  const directoryName = trail.at(-1)?.name ?? project.name;
  const preference = layoutPreference(projectId);
  const layout = useStore(preference);
  const Layout = layouts[layout].component;
  const listed = useListedEntries(projectId);
  const entries = listed(listing);
  useEffect(() => subscriptions.entries(projectId), [subscriptions, projectId]);

  const showFile = (shown: EntryRef) => {
    if (directory) void navigate({ search: toFileSearch(directory, shown), replace: true, state: true });
  };
  const openFile = (folder: EntryRef, opened: EntryRef) =>
    void navigate({ search: toFileSearch(folder, opened), state: { fromDirectory: true } });
  const openFolder = (folder: EntryRef | null) => void navigate({ search: toDirectorySearch(folder) });
  const leaveTo = (folder: EntryRef) => void navigate({ search: toDirectorySearch(folder), replace: true });
  const onOpen = (entry: Entry) => {
    if (entry.kind === "directory") openFolder(entry.ref);
    else if (entry.kind === "file" && directory) openFile(directory, entry.ref);
  };
  const preloadFolder = (folder: EntryRef) => router.preloadRoute(directoryLink(projectId, folder));
  const prefetch = (entry: Entry) => {
    if (entry.kind === "directory") void preloadFolder(entry.ref);
  };
  useFoldersAhead(projectId, entries, preloadFolder);
  const closeViewer = () => {
    if (router.history.location.state.fromDirectory) router.history.back();
    else void navigate({ search: toDirectorySearch(directory), replace: true });
  };

  if (error && !isFetching) throw error;

  return (
    <>
      <PageHeader
        actions={
          <>
            <AddMountButton projectId={projectId} />
            {layouts[layout].sortsByColumn ? null : <SortMenu projectId={projectId} />}
            <LayoutSwitcher value={layout} onChange={preference.set} />
          </>
        }
      >
        <DirectoryBreadcrumbs project={project} trail={trail} />
        {directory ? (
          <FavoriteButton projectId={projectId} target={entryReference(directory)} name={directoryName} />
        ) : null}
      </PageHeader>
      {Layout ? (
        <DirectoryView
          key={directoryKey(directory)}
          projectId={projectId}
          directory={directory}
          entries={entries}
          layout={Layout}
          shown={file}
          onOpen={onOpen}
          onIntent={prefetch}
        />
      ) : (
        <PanelView
          project={project}
          directory={directory}
          trail={trail}
          shown={file}
          onNavigate={openFolder}
          onOpenFile={openFile}
        />
      )}
      <DragLayer projectId={projectId} trail={trail} onLeave={leaveTo} />
      {directory && file ? (
        <FileViewer
          projectId={projectId}
          directory={directory}
          directoryName={directoryName}
          entries={listed(listing, file)}
          file={file}
          composing={composing === entryKey(file)}
          onShow={showFile}
          onClose={closeViewer}
        />
      ) : null}
    </>
  );
}

function BrowserError({ error }: ErrorComponentProps) {
  if (error instanceof DirectoryMissing) {
    return <Navigate from={Route.fullPath} search={toDirectorySearch(error.nearest)} replace />;
  }
  return <PageError error={error} />;
}
