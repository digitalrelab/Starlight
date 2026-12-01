import {
  BubbleChatIcon,
  CloudIcon,
  DashboardSpeed02Icon,
  Folder01Icon,
  HardDriveIcon,
  Layers01Icon,
  PaintBoardIcon,
  Plug01Icon,
  RefreshDotIcon,
} from "@hugeicons-pro/core-stroke-rounded";
import { linkOptions } from "@tanstack/react-router";
import { GitIcon } from "./git-icon.ts";
import { StarchiveIcon } from "./starchive-icon.ts";

export const SETTINGS_SECTIONS = [
  {
    title: "General",
    pages: [
      { label: "Appearance", icon: PaintBoardIcon, link: linkOptions({ to: "/settings/appearance" }) },
      { label: "Projects", icon: Layers01Icon, link: linkOptions({ to: "/settings/projects" }) },
      { label: "Files", icon: Folder01Icon, link: linkOptions({ to: "/settings/files" }) },
      { label: "Disk", icon: HardDriveIcon, link: linkOptions({ to: "/settings/disk" }) },
      { label: "Updates", icon: RefreshDotIcon, link: linkOptions({ to: "/settings/updates" }) },
      { label: "Starchive", icon: StarchiveIcon, link: linkOptions({ to: "/settings/starchive" }) },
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
    title: "Development",
    pages: [
      { label: "Git", icon: GitIcon, link: linkOptions({ to: "/settings/git" }) },
      { label: "Cloudflare", icon: CloudIcon, link: linkOptions({ to: "/settings/cloudflare" }) },
    ],
  },
] as const;
