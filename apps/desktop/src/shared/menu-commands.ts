export interface MenuCommand {
  readonly label: string;
  readonly key: string;
}

export const COMMAND_PALETTE: MenuCommand = { label: "Go to Anything", key: "K" };
export const CREATE_PALETTE: MenuCommand = { label: "New", key: "N" };
export const PROJECT_SWITCHER: MenuCommand = { label: "Go to Project", key: "O" };
export const SETTINGS: MenuCommand = { label: "Settings", key: "," };
