import type { Repository } from "@starlight/client";

export const headLabel = ({ head }: Repository) => head && (head._tag === "Branch" ? head.name : head.id);
