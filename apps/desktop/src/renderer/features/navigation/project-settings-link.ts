import { linkOptions } from "@tanstack/react-router";

export const PROJECT_SETTINGS_LABEL = "Project Settings";

export const projectSettingsLink = (projectId: string) =>
  linkOptions({ to: "/settings/projects/$projectId", params: { projectId } });
