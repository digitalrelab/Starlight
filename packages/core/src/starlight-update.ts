const OPENING = "Update from Starlight, not the user:";

export const starlightUpdate = (text: string) => `${OPENING} ${text}`;

export const isStarlightUpdate = (text: string) => text.startsWith(OPENING);
