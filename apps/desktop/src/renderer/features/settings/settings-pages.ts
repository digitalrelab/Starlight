import {
  BubbleChatIcon,
  DashboardSpeed02Icon,
  Folder01Icon,
  FolderGitIcon,
  HardDriveIcon,
  PaintBoardIcon,
  Plug01Icon,
  PlugSocketIcon,
  RefreshDotIcon,
  RepositoryIcon,
} from "@hugeicons-pro/core-stroke-rounded";
import { linkOptions } from "@tanstack/react-router";

export const SETTINGS_SECTIONS = [
  {
    title: "General",
    pages: [
      { label: "Appearance", icon: PaintBoardIcon, link: linkOptions({ to: "/settings/appearance" }) },
      { label: "Files", icon: Folder01Icon, link: linkOptions({ to: "/settings/files" }) },
      { label: "Disk", icon: HardDriveIcon, link: linkOptions({ to: "/settings/disk" }) },
      { label: "Updates", icon: RefreshDotIcon, link: linkOptions({ to: "/settings/updates" }) },
    ],
  },
  {
    title: "AI",
    pages: [
      { label: "Providers", icon: Plug01Icon, link: linkOptions({ to: "/settings/providers" }) },
      { label: "Chat", icon: BubbleChatIcon, link: linkOptions({ to: "/settings/chat" }) },
      { label: "Usage", icon: DashboardSpeed02Icon, link: linkOptions({ to: "/settings/usage" }) },
    ],
  },
  {
    title: "Git",
    pages: [
      { label: "Connections", icon: PlugSocketIcon, link: linkOptions({ to: "/settings/connections" }) },
      { label: "Repositories", icon: RepositoryIcon, link: linkOptions({ to: "/settings/repositories" }) },
    ],
  },
] as const;
