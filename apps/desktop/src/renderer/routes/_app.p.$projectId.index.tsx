import {
  type Crumb,
  DirectoryMissing,
  type Entry,
  type EntryRef,
  entryKey,
  entryReference,
  type FilterRequest,
  hasOneFolder,
  type Listing,
  type Project,
  ranksByColor,
} from "@starlight/client";
import { FilterRemoveIcon } from "@hugeicons-pro/core-stroke-rounded";
import { useStore } from "@starlight/store";
import { Button, Menu } from "@starlight/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  type ErrorComponentProps,
  Navigate,
  redirect,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { DirectoryBreadcrumbs } from "#renderer/features/browser/directory-breadcrumbs.tsx";
import {
  directoryKey,
  type DirectorySearch,
  parseDirectorySearch,
  toDirectory,
  toDirectorySearch,
  toFile,
  toFileSearch,
} from "#renderer/features/navigation/directory-search.ts";
import { directoryLink } from "#renderer/features/navigation/entry-links.ts";
import { folderNameOf } from "#renderer/features/navigation/folder-names.ts";
import { DirectoryView } from "#renderer/features/browser/directory-view.tsx";
import {
  filterRequest,
  type FilterSearch,
  parseFilterSearch,
  useFilteredContents,
  useWithOpened,
} from "#renderer/features/browser/filtered.ts";
import { layoutPreference } from "#renderer/features/browser/layout-preference.ts";
import { LayoutSwitcher } from "#renderer/features/browser/layout-switcher.tsx";
import { useListedEntries } from "#renderer/features/browser/listed-entries.ts";
import { SortMenu } from "#renderer/features/browser/sort-controls.tsx";
import { type SortControl, sortingPreference } from "#renderer/features/browser/sorting.ts";
import { type LayoutDefinition, layouts, shownLayout } from "#renderer/features/browser/layouts/registry.ts";
import { DragLayer } from "#renderer/features/browser/moving/drag-layer.tsx";
import { PanelView } from "#renderer/features/browser/panel/panel-view.tsx";
import { useFoldersAhead } from "#renderer/features/browser/use-folders-ahead.ts";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { type Contents, useFolderContents } from "#renderer/features/files/contents.ts";
import { hiddenFiles } from "#renderer/features/files/hidden-files.ts";
import type { Filter } from "#renderer/features/filters/filter.ts";
import { AddToFilter, FilterBar } from "#renderer/features/filters/filter-bar.tsx";
import { parseFilter } from "#renderer/features/filters/parse.ts";
import { type FilterSource, FilterSourceContext } from "#renderer/features/filters/source.ts";
import { PageError } from "#renderer/features/shell/page-error.tsx";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { FileViewer } from "#renderer/features/viewer/file-viewer.tsx";
import { AddMountButton } from "#renderer/features/projects/add-mount-button.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { startOfToday, useToday } from "#renderer/lib/days.ts";

export const Route = createFileRoute("/_app/p/$projectId/")({
  validateSearch: (search: Record<string, unknown>): DirectorySearch & FilterSearch => ({
    ...parseDirectorySearch(search),
    ...parseFilterSearch(search),
  }),
  loaderDeps: ({ search }) => ({
    directory: toDirectory(search),
    filter: search.filter,
    sort: search.sort,
  }),
  loader: async ({ context, params: { projectId }, deps }) => {
    const { queryClient, queries } = context;
    const { directory } = deps;
    if (!directory && hasOneFolder(await queryClient.ensureQueryData(queries.project(projectId)))) {
      const topLevel = queries.entries(projectId, null);
      const { entries } = await queryClient.fetchQuery({ ...topLevel, staleTime: 0 });
      const root = entries.find(({ kind }) => kind === "directory");
      if (root) throw redirect({ ...directoryLink(projectId, root.ref), replace: true });
    }
    const request = filterRequest(deps, {
      sorting: sortingPreference(projectId).get(),
      includeHidden: hiddenFiles.get() === "show",
      today: startOfToday(),
    });
    const prepare = async () => {
      if (request)
        await queryClient.ensureInfiniteQueryData(queries.filteredEntries(projectId, directory, request));
      else if (layouts[layoutPreference(projectId).get()].needsMedia)
        await queryClient.ensureQueryData(queries.media(projectId, directory));
    };
    await Promise.all([queryClient.ensureQueryData(queries.entries(projectId, directory)), prepare()]);
  },
  component: Browser,
  errorComponent: BrowserError,
});

interface ListingProps {
  readonly project: Project;
  readonly directory: EntryRef | null;
  readonly trail: ReadonlyArray<Crumb>;
  readonly name: string;
  readonly file: EntryRef | null;
  readonly layout: LayoutDefinition;
  readonly sort: SortControl;
  readonly onOpen: (entry: Entry) => void;
  readonly onPreload: (folder: EntryRef) => Promise<unknown>;
  readonly view: (contents: Contents) => ReactNode;
}

const intentOf = (onPreload: ListingProps["onPreload"]) => (entry: Entry) => {
  if (entry.kind === "directory") void onPreload(entry.ref);
};

interface FolderListingProps extends ListingProps {
  readonly listing: Listing;
  readonly onNavigate: (directory: EntryRef | null) => void;
  readonly onOpenFile: (directory: EntryRef, file: EntryRef) => void;
}

const FolderListing = ({
  project,
  directory,
  trail,
  file,
  layout: { component, needsMedia = false },
  sort,
  listing,
  onOpen,
  onPreload,
  onNavigate,
  onOpenFile,
  view,
}: FolderListingProps) => {
  const projectId = project.id;
  const listed = useListedEntries(projectId);
  const entries = listed(listing);
  const contents = useFolderContents({
    projectId,
    folder: trail.at(-1) ?? null,
    entries,
    processesMedia: needsMedia,
  });
  useFoldersAhead(projectId, entries, onPreload);
  return (
    <>
      {component ? (
        <DirectoryView
          key={directoryKey(directory)}
          projectId={projectId}
          directory={directory}
          contents={contents}
          layout={component}
          needsMedia={needsMedia}
          sort={sort}
          shown={file}
          empty="Empty folder"
          onOpen={onOpen}
          onIntent={intentOf(onPreload)}
        />
      ) : (
        <PanelView
          project={project}
          directory={directory}
          trail={trail}
          shown={file}
          onNavigate={onNavigate}
          onOpenFile={onOpenFile}
        />
      )}
      {file ? view({ ...contents, entries: listed(listing, file) }) : null}
    </>
  );
};

interface FilteredListingProps extends ListingProps {
  readonly request: FilterRequest;
  readonly onClear: () => void;
}

const FilteredListing = ({
  project,
  directory,
  trail,
  name,
  file,
  layout: { component, needsMedia = false },
  sort,
  request,
  onOpen,
  onPreload,
  onClear,
  view,
}: FilteredListingProps) => {
  const projectId = project.id;
  const contents = useFilteredContents({ projectId, directory, name, depth: trail.length, request });
  const viewed = useWithOpened(contents, file);
  return (
    <>
      {component ? (
        <DirectoryView
          key={JSON.stringify([directory, request.where])}
          projectId={projectId}
          directory={directory}
          contents={contents}
          layout={component}
          needsMedia={needsMedia}
          sort={sort}
          shown={file}
          empty={
            <div className="flex flex-col items-center gap-3">
              No matches
              <Button intent="secondary" onClick={onClear}>
                Clear filters
              </Button>
            </div>
          }
          background={
            <Menu.Item icon={FilterRemoveIcon} onClick={onClear}>
              Clear filters
            </Menu.Item>
          }
          onOpen={onOpen}
          onIntent={intentOf(onPreload)}
        />
      ) : null}
      {file && viewed ? view(viewed) : null}
    </>
  );
};

function Browser() {
  const { projectId } = Route.useParams();
  const { directory, filter = [], sort: chosen = null } = Route.useLoaderDeps();
  const file = toFile(Route.useSearch());
  const navigate = Route.useNavigate();
  const router = useRouter();
  const composing = useRouterState({ select: ({ location }) => location.state.composing });
  const latestFilter = useRouterState({
    select: ({ location }) => parseFilter(location.search.filter),
    structuralSharing: true,
  });
  const { queries } = useStarlight();
  const { data: project } = useSuspenseQuery(queries.project(projectId));
  const { data: listing, error, isFetching } = useSuspenseQuery(queries.entries(projectId, directory));
  const trail = listing.trail.map((crumb) => ({ ...crumb, name: folderNameOf(project, crumb) }));
  const name = trail.at(-1)?.name ?? project.name;
  const sortings = sortingPreference(projectId);
  const sorting = useStore(sortings);
  const includeHidden = useStore(hiddenFiles) === "show";
  const today = useToday();
  const request = filterRequest({ filter, sort: chosen }, { sorting, includeHidden, today });
  const preference = layoutPreference(projectId);
  const layoutId = shownLayout(useStore(preference), request !== null);
  const layout = layouts[layoutId];

  const ranks = request !== null && ranksByColor(request.where);
  const sort: SortControl = ranks
    ? {
        ranks,
        sorting: chosen,
        sortBy: (next) =>
          void navigate({
            search: ({ sort: _sort, ...search }) => ({ ...search, ...(next && { sort: next }) }),
            replace: true,
          }),
      }
    : {
        ranks,
        sorting,
        sortBy: (next) => {
          if (next) sortings.set(next);
        },
      };

  const commit = (next: Filter) =>
    void navigate({
      search: ({ filter: _filter, sort: kept, ...search }) =>
        next.length === 0 ? search : { ...search, filter: next, ...(kept && { sort: kept }) },
    });
  const shownFilter = latestFilter.length > 0 ? latestFilter : filter;
  const source: FilterSource = {
    projectId,
    directory,
    filter: shownFilter,
    scope: { where: request?.where ?? null, includeHidden },
    commit,
  };

  const showFile = (shown: EntryRef) =>
    void navigate({
      search: (search) => ({ ...search, source: shown.source, file: shown.id }),
      replace: true,
      state: true,
    });
  const openFile = (folder: EntryRef, opened: EntryRef) =>
    void navigate({ search: toFileSearch(folder, opened), state: { fromDirectory: true } });
  const openFolder = (folder: EntryRef | null) => void navigate({ search: toDirectorySearch(folder) });
  const leaveTo = (folder: EntryRef) => void navigate({ search: toDirectorySearch(folder), replace: true });
  const onOpen = (entry: Entry) => {
    if (entry.kind === "directory") openFolder(entry.ref);
    else if (entry.kind === "file")
      void navigate({
        search: (search) => ({ ...search, source: entry.ref.source, file: entry.ref.id }),
        state: { fromDirectory: true },
      });
  };
  const closeViewer = () => {
    if (router.history.location.state.fromDirectory) router.history.back();
    else void navigate({ search: ({ file: _file, ...search }) => search, replace: true });
  };

  if (error && !isFetching) throw error;

  const listingProps: ListingProps = {
    project,
    directory,
    trail,
    name,
    file,
    layout,
    sort,
    onOpen,
    onPreload: (folder) => router.preloadRoute(directoryLink(projectId, folder)),
    view: (contents) =>
      file ? (
        <FileViewer
          projectId={projectId}
          name={name}
          contents={contents}
          file={file}
          composing={composing === entryKey(file)}
          onShow={showFile}
          onClose={closeViewer}
        />
      ) : null,
  };

  return (
    <FilterSourceContext value={source}>
      <PageHeader
        actions={
          <>
            <AddMountButton projectId={projectId} />
            {filter.length === 0 ? <AddToFilter /> : null}
            {layout.sortsByColumn && !ranks ? null : <SortMenu {...sort} />}
            <LayoutSwitcher value={layoutId} filtering={request !== null} onChange={preference.set} />
          </>
        }
      >
        <DirectoryBreadcrumbs project={project} trail={trail} />
        {directory ? (
          <FavoriteButton projectId={projectId} target={entryReference(directory)} name={name} />
        ) : null}
      </PageHeader>
      {filter.length === 0 ? null : <FilterBar />}
      {request ? (
        <FilteredListing {...listingProps} request={request} onClear={() => commit([])} />
      ) : (
        <FolderListing {...listingProps} listing={listing} onNavigate={openFolder} onOpenFile={openFile} />
      )}
      <DragLayer projectId={projectId} trail={trail} onLeave={leaveTo} />
    </FilterSourceContext>
  );
}

function BrowserError({ error }: ErrorComponentProps) {
  if (error instanceof DirectoryMissing) {
    return <Navigate from={Route.fullPath} search={toDirectorySearch(error.nearest)} replace />;
  }
  return <PageError error={error} />;
}
