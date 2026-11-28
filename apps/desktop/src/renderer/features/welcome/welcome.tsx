import { FolderAddIcon, Settings01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Button, Icon, IconButton } from "@starlight/ui";
import { Link } from "@tanstack/react-router";
import { useCreateProject } from "#renderer/features/projects/use-create-project.ts";
import { UpdateButton } from "#renderer/features/updates/update-button.tsx";
import logo from "#build/icon.svg?url";

export const Welcome = () => {
  const createProject = useCreateProject();

  return (
    <main className="flex h-full flex-col">
      <div className="h-titlebar shrink-0 app-drag" />
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 px-6 text-center">
        <div className="flex flex-col items-center gap-2">
          <img src={logo} alt="" draggable={false} className="mb-2 size-28" />
          <h1 className="text-3xl font-medium">Welcome to Starlight</h1>
          <p className="text-subtle">Start a project from any folder.</p>
        </div>
        <div className="flex flex-col items-center gap-2">
          <Button
            intent="secondary"
            className="h-control-lg px-4"
            onClick={createProject.run}
            disabled={createProject.pending}
          >
            <Icon icon={FolderAddIcon} />
            New Project…
          </Button>
          {createProject.error ? <p className="text-sm text-danger">{createProject.error.message}</p> : null}
        </div>
      </div>
      <footer className="flex h-titlebar shrink-0 items-center px-2">
        <IconButton icon={Settings01Icon} label="Settings" render={<Link to="/settings" />} />
        <UpdateButton className="ml-auto" />
      </footer>
    </main>
  );
};
