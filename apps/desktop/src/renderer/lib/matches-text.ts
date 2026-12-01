import { foldText } from "@starlight/client";

export const matchesText = (text: string, term: string) => foldText(text).includes(foldText(term));
