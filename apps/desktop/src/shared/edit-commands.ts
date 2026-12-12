export const EDIT_COMMANDS = ["cut", "copy", "paste"] as const;

export type EditCommand = (typeof EDIT_COMMANDS)[number];

export const isEditCommand = (value: unknown): value is EditCommand =>
  EDIT_COMMANDS.some((command) => command === value);
