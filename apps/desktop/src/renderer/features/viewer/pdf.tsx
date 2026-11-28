import type { FileSource } from "@starlight/client";
import { Suspense } from "react";
import { fileUrl } from "#shared/files.ts";
import { PDF_ASSETS } from "#shared/pdf-assets.ts";
import { Notice } from "./media.tsx";
import { PdfViewer } from "./pdf-viewer.ts";

const PDF_ASSETS_URL = new URL(`${PDF_ASSETS}/`, document.baseURI).href;

export const Pdf = ({ source }: { readonly source: FileSource }) => (
  <Suspense fallback={null}>
    <PdfViewer
      url={fileUrl(source.token)}
      assetsUrl={PDF_ASSETS_URL}
      failure={<Notice kind="pdf">Can’t open this PDF</Notice>}
      className="size-full"
    />
  </Suspense>
);
