import type { StarchiveEnvironment } from "@starlight/contracts";

export interface Endpoints {
  readonly clerk: string;
  readonly clientId: string;
  readonly accounts: string;
}

export const environments: Readonly<Record<StarchiveEnvironment, Endpoints>> = {
  staging: {
    clerk: "https://fit-mayfly-6023.clerk.accounts.dev",
    clientId: "DdMIpgapMPLsvwiz",
    accounts: "https://id.starchive.dev",
  },
  production: {
    clerk: "https://clerk.starchive.net",
    clientId: "nxhPennu9hJ73Ebg",
    accounts: "https://id.starchive.net",
  },
};
