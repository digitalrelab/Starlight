import { toasts } from "@starlight/ui";
import { formatCount, formatSize } from "#renderer/lib/format.ts";

const SHOW_AFTER_MS = 1000;

const percentFormat = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 0 });

const titleOf = (files: ReadonlyArray<File>) =>
  `Copying ${files.length === 1 ? files[0]?.name : formatCount(files.length, "file")}`;

export const showCopyProgress = (files: ReadonlyArray<File>, onCancel: () => void) => {
  const size = files.reduce((total, file) => total + file.size, 0);
  const copied = new Map<File, number>();
  let toast: string | undefined;
  let shown: string | undefined;

  const describe = () => {
    const done = [...copied.values()].reduce((total, bytes) => total + bytes, 0);
    return `${percentFormat.format(done / size || 0)} of ${formatSize(size)}`;
  };

  const timer = setTimeout(() => {
    shown = describe();
    toast = toasts.add({
      title: titleOf(files),
      description: shown,
      timeout: 0,
      actionProps: { children: "Cancel", onClick: onCancel },
    });
  }, SHOW_AFTER_MS);

  return {
    update: (file: File, bytes: number) => {
      copied.set(file, bytes);
      const description = describe();
      if (toast === undefined || description === shown) return;
      shown = description;
      toasts.update(toast, { description });
    },
    close: () => {
      clearTimeout(timer);
      if (toast !== undefined) toasts.close(toast);
    },
  };
};
