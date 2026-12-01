import type { ProcessPage } from "@starlight/client";

export const pageAddress = ({ port, path }: ProcessPage) => `localhost:${port}${path === "/" ? "" : path}`;
