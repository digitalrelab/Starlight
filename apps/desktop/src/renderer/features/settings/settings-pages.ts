import {
  ChatBubbleIcon,
  CloudIcon,
  FolderIcon,
  GaugeIcon,
  HardDriveIcon,
  LayersIcon,
  PaletteIcon,
  PlugIcon,
  RefreshDotIcon,
  ServerIcon,
} from "@starlight/icons";
import { linkOptions } from "@tanstack/react-router";
import { GitIcon } from "./git-icon.ts";
import { StarchiveIcon } from "./starchive-icon.ts";

export const SETTINGS_SECTIONS = [
  {
    title: "General",
    pages: [
      { label: "Appearance", icon: PaletteIcon, link: linkOptions({ to: "/settings/appearance" }) },
      { label: "Projects", icon: LayersIcon, link: linkOptions({ to: "/settings/projects" }) },
      { label: "Files", icon: FolderIcon, link: linkOptions({ to: "/settings/files" }) },
      { label: "Disk", icon: HardDriveIcon, link: linkOptions({ to: "/settings/disk" }) },
      { label: "Updates", icon: RefreshDotIcon, link: linkOptions({ to: "/settings/updates" }) },
      { label: "Starchive", icon: StarchiveIcon, link: linkOptions({ to: "/settings/starchive" }) },
    ],
  },
  {
    title: "AI",
    pages: [
      { label: "Providers", icon: PlugIcon, link: linkOptions({ to: "/settings/providers" }) },
      { label: "MCP servers", icon: ServerIcon, link: linkOptions({ to: "/settings/mcp-servers" }) },
      { label: "Chat", icon: ChatBubbleIcon, link: linkOptions({ to: "/settings/chat" }) },
      { label: "Usage", icon: GaugeIcon, link: linkOptions({ to: "/settings/usage" }) },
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
