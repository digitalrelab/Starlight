import { DirectoryMissing, type Entry, type EntryRef, entryKey } from "@starlight/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  type ErrorComponentProps,
  Navigate,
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
} from "#renderer/features/browser/directory-search.ts";
import { DirectoryView } from "#renderer/features/browser/directory-view.tsx";
import { layoutPreference } from "#renderer/features/browser/layout-preference.ts";
import { LayoutSwitcher } from "#renderer/features/browser/layout-switcher.tsx";
import { useListedEntries } from "#renderer/features/browser/listed-entries.ts";
import { SortMenu } from "#renderer/features/browser/sort-controls.tsx";
import { layouts } from "#renderer/features/browser/layouts/registry.ts";
import { EntryMoves } from "#renderer/features/browser/moving/entry-moves.tsx";
import { NewEntryMenu } from "#renderer/features/browser/naming/new-entry-menu.tsx";
import { PanelView } from "#renderer/features/browser/panel/panel-view.tsx";
import { useFoldersAhead } from "#renderer/features/browser/use-folders-ahead.ts";
import { PageError } from "#renderer/features/shell/page-error.tsx";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { FileViewer } from "#renderer/features/viewer/file-viewer.tsx";
import { AddMountButton } from "#renderer/features/projects/add-mount-button.tsx";
import { rememberDirectory } from "#renderer/features/projects/project-memory.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { useStore } from "#renderer/lib/store.ts";

interface Browsed {
  readonly params: { readonly projectId: string };
  readonly loaderDeps: { readonly directory: EntryRef | null };
}

const rememberBrowsed = ({ params, loaderDeps: { directory } }: Browsed) => {
  if (directory) rememberDirectory(params.projectId, directory);
};

export const Route = createFileRoute("/_app/p/$projectId/")({
  validateSearch: parseDirectorySearch,
  loaderDeps: ({ search }) => ({ directory: toDirectory(search) }),
  loader: ({ context, params, deps }) => {
    const { queryClient, queries } = context;
    return Promise.all([
      queryClient.ensureQueryData(queries.entries(params.projectId, deps.directory)),
      layouts[layoutPreference(params.projectId).get()].preload?.(context, params.projectId, deps.directory),
    ]);
  },
  onEnter: rememberBrowsed,
  onStay: rememberBrowsed,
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
  const preference = layoutPreference(projectId);
  const layout = useStore(preference);
  const Layout = layouts[layout].component;
  const entries = useListedEntries(projectId)(listing);
  useEffect(() => subscriptions.entries(projectId), [subscriptions, projectId]);

  const showFile = (shown: EntryRef) => {
    if (directory) void navigate({ search: toFileSearch(directory, shown), replace: true, state: true });
  };
  const openFile = (folder: EntryRef, opened: EntryRef, composing?: string) =>
    void navigate({ search: toFileSearch(folder, opened), state: { fromDirectory: true, composing } });
  const openFolder = (folder: EntryRef | null) => void navigate({ search: toDirectorySearch(folder) });
  const leaveTo = (folder: EntryRef) => void navigate({ search: toDirectorySearch(folder), replace: true });
  const onOpen = (entry: Entry) => {
    if (entry.kind === "directory") openFolder(entry.ref);
    else if (entry.kind === "file" && directory) openFile(directory, entry.ref);
  };
  const onCompose = (folder: EntryRef, created: EntryRef) => openFile(folder, created, entryKey(created));
  const preloadFolder = (folder: EntryRef) =>
    router.preloadRoute({
      to: "/p/$projectId",
      params: { projectId },
      search: toDirectorySearch(folder),
    });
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
            {directory ? (
              <NewEntryMenu
                projectId={projectId}
                directory={directory}
                entries={listing.entries}
                onCompose={(created) => onCompose(directory, created)}
              />
            ) : null}
            <AddMountButton projectId={projectId} />
            {layouts[layout].sortsByColumn ? null : <SortMenu projectId={projectId} />}
            <LayoutSwitcher value={layout} onChange={preference.set} />
          </>
        }
      >
        <DirectoryBreadcrumbs project={project} trail={listing.trail} />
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
          onCompose={onCompose}
          onIntent={prefetch}
        />
      ) : (
        <PanelView
          projectId={projectId}
          projectName={project.name}
          directory={directory}
          trail={listing.trail}
          shown={file}
          onNavigate={openFolder}
          onOpenFile={openFile}
          onCompose={onCompose}
        />
      )}
      <EntryMoves projectId={projectId} trail={listing.trail} onLeave={leaveTo} />
      {directory && file ? (
        <FileViewer
          projectId={projectId}
          directory={directory}
          directoryName={listing.trail.at(-1)?.name ?? project.name}
          entries={entries}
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
