import { pasteData } from "./paste-data.ts";

export const pasteFiles = (paste: (files: ReadonlyArray<File>) => boolean) =>
  pasteData((data) => {
    const files = data.getData("text/plain") === "" ? [...data.files] : [];
    return files.length > 0 && paste(files);
  });
