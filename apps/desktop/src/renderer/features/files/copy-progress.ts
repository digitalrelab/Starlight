import { toasts } from "@starlight/ui";
import { formatCount, formatSize } from "#renderer/lib/format.ts";

const SHOW_AFTER_MS = 1000;

const percentFormat = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 0 });

const titleOf = (files: ReadonlyArray<File>) =>
  `Copying ${files.length === 1 ? files[0]?.name : formatCount(files.length, "file")}`;

export const showCopyProgress = (files: ReadonlyArray<File>, onCancel: () => void) => {
  const size = files.reduce((total, file) => total + file.size, 0);
  const copied = new Map<File, number>();
  const id = crypto.randomUUID();
  let shown = "";

  const describe = () => {
    const done = [...copied.values()].reduce((total, bytes) => total + bytes, 0);
    return `${percentFormat.format(done / size || 0)} of ${formatSize(size)}`;
  };

  const show = () =>
    toasts.add({
      id,
      title: titleOf(files),
      description: describe(),
      timeout: 0,
      actionProps: { children: "Cancel", onClick: onCancel },
    });
  const timer = setTimeout(show, SHOW_AFTER_MS);

  return {
    update: (file: File, bytes: number) => {
      copied.set(file, bytes);
      const description = describe();
      if (description === shown) return;
      shown = description;
      toasts.update(id, { description });
    },
    close: () => {
      clearTimeout(timer);
      toasts.close(id);
    },
  };
};
