import { VolumeHighIcon, VolumeLowIcon, VolumeMutedIcon } from "@starlight/icons";

export const volumeIcon = (level: number) => {
  if (level === 0) return VolumeMutedIcon;
  return level < 0.5 ? VolumeLowIcon : VolumeHighIcon;
};
