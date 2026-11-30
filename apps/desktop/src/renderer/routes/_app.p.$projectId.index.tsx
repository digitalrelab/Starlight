import {
  DirectoryMissing,
  type Entry,
  type EntryRef,
  entryKey,
  entryReference,
  hasOneFolder,
  ranksByColor,
} from "@starlight/client";
import { useStore } from "@starlight/store";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  type ErrorComponentProps,
  Navigate,
  redirect,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { DirectoryBreadcrumbs } from "#renderer/features/browser/directory-breadcrumbs.tsx";
import { ChangesViewer } from "#renderer/features/changes/changes-viewer.tsx";
import { type ChangesSearch, parseChangesSearch } from "#renderer/features/navigation/changes-search.ts";
import {
  type DirectorySearch,
  parseDirectorySearch,
  toDirectory,
  toDirectorySearch,
  toFile,
  toFileSearch,
} from "#renderer/features/navigation/directory-search.ts";
import { directoryLink } from "#renderer/features/navigation/entry-links.ts";
import { folderNameOf } from "#renderer/features/navigation/folder-names.ts";
import {
  filterRequest,
  type FilterSearch,
  parseFilterSearch,
} from "#renderer/features/browser/filter-request.ts";
import { layoutPreference } from "#renderer/features/browser/layout-preference.ts";
import { LayoutSwitcher } from "#renderer/features/browser/layout-switcher.tsx";
import { layouts, shownLayout } from "#renderer/features/browser/layouts/registry.ts";
import { FilteredListing } from "#renderer/features/browser/listings/filtered-listing.tsx";
import { FolderListing } from "#renderer/features/browser/listings/folder-listing.tsx";
import type { ListingProps } from "#renderer/features/browser/listings/types.ts";
import { DragLayer } from "#renderer/features/browser/moving/drag-layer.tsx";
import { SortMenu } from "#renderer/features/browser/sort-controls.tsx";
import { type SortControl, sortingPreference } from "#renderer/features/browser/sorting.ts";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { hiddenFiles } from "#renderer/features/files/hidden-files.ts";
import type { Filter } from "#renderer/features/filters/filter.ts";
import { FilterBar, FilterButton } from "#renderer/features/filters/filter-bar.tsx";
import { parseFilter } from "#renderer/features/filters/parse.ts";
import { type FilterSource, FilterSourceContext } from "#renderer/features/filters/source.ts";
import { PageError } from "#renderer/features/shell/page-error.tsx";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { FileViewer } from "#renderer/features/viewer/file-viewer.tsx";
import { useCloseViewer } from "#renderer/features/viewer/use-close-viewer.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { startOfToday, useToday } from "#renderer/lib/days.ts";

type BrowserSearch = DirectorySearch & FilterSearch & ChangesSearch;

export const Route = createFileRoute("/_app/p/$projectId/")({
  validateSearch: (search: Record<string, unknown>): BrowserSearch => ({
    ...parseDirectorySearch(search),
    ...parseChangesSearch(search),
    ...parseFilterSearch(search),
  }),
  loaderDeps: ({ search }) => ({
    directory: toDirectory(search),
    filter: search.filter ?? [],
    sort: search.sort ?? null,
  }),
  loader: {
    handler: async ({ context, params: { projectId }, deps }) => {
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
      const listing = queryClient.query({
        ...queries.entries(projectId, directory),
        staleTime: ({ state }) => (state.status === "error" ? 0 : "static"),
      });
      await Promise.all([listing, prepare()]);
    },
    staleReloadMode: "blocking",
  },
  component: Browser,
  errorComponent: BrowserError,
});

const withFile =
  ({ source, id }: EntryRef) =>
  (search: BrowserSearch) => ({ ...search, source, file: id });

function Browser() {
  const { projectId } = Route.useParams();
  const { directory, filter, sort: chosen } = Route.useLoaderDeps();
  const search = Route.useSearch();
  const file = toFile(search);
  const navigate = Route.useNavigate();
  const router = useRouter();
  const composing = useRouterState({ select: ({ location }) => location.state.composing });
  const revealed = useRouterState({ select: ({ location }) => location.state.revealed });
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
    void navigate({ search: withFile(shown), replace: true, state: true });
  const openFile = (folder: EntryRef, opened: EntryRef) =>
    void navigate({ search: toFileSearch(folder, opened), state: { closesToPrevious: true } });
  const openFolder = (folder: EntryRef | null) => void navigate({ search: toDirectorySearch(folder) });
  const leaveTo = (folder: EntryRef) => void navigate({ search: toDirectorySearch(folder), replace: true });
  const onOpen = (entry: Entry) => {
    if (entry.kind === "directory") openFolder(entry.ref);
    else if (entry.kind === "file")
      void navigate({ search: withFile(entry.ref), state: { closesToPrevious: true } });
  };
  const closeViewer = useCloseViewer(
    () => void navigate({ search: ({ file: _file, changes: _changes, ...kept }) => kept, replace: true }),
  );

  if (error && !isFetching) throw error;

  const preloadFolder = (folder: EntryRef) => router.preloadRoute(directoryLink(projectId, folder));
  const listingProps: ListingProps = {
    project,
    directory,
    trail,
    name,
    file,
    initialSelection: revealed ?? null,
    layout,
    sort,
    onOpen,
    onIntent: (entry) => {
      if (entry.kind === "directory") void preloadFolder(entry.ref);
    },
    renderViewer: (contents, shown) => (
      <FileViewer
        projectId={projectId}
        name={name}
        contents={contents}
        file={shown}
        composing={composing === entryKey(shown)}
        onShow={showFile}
        onClose={closeViewer}
      />
    ),
  };

  return (
    <FilterSourceContext value={source}>
      <PageHeader
        actions={
          <>
            <FilterButton wanted={filter.length === 0} />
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
      <FilterBar wanted={filter.length > 0} />
      {request ? (
        <FilteredListing {...listingProps} request={request} onClear={() => commit([])} />
      ) : (
        <FolderListing
          {...listingProps}
          preloadFolder={preloadFolder}
          onNavigate={openFolder}
          onOpenFile={openFile}
        />
      )}
      <DragLayer projectId={projectId} trail={trail} onLeave={leaveTo} />
      {search.changes ? (
        <ChangesViewer
          projectId={projectId}
          item={search.changes}
          backTo={name}
          onShow={(changes) =>
            void navigate({ search: (current) => ({ ...current, changes }), replace: true, state: true })
          }
          onClose={closeViewer}
        />
      ) : null}
    </FilterSourceContext>
  );
}

function BrowserError({ error }: ErrorComponentProps) {
  if (error instanceof DirectoryMissing) {
    return <Navigate from={Route.fullPath} search={toDirectorySearch(error.nearest)} replace />;
  }
  return <PageError error={error} />;
}
