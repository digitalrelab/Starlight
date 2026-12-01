const NO_SPACE_AFTER = /(?:^|[\s([{“‘])["']?$/;

export const spaceAfter = (before: string) => (NO_SPACE_AFTER.test(before) ? "" : " ");

export const appendInline = (before: string, text: string) => `${before}${spaceAfter(before)}${text} `;
