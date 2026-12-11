import type { OAuthClientProvider, OAuthDiscoveryState } from "@modelcontextprotocol/sdk/client/auth.js";
import type { OAuthClientInformationMixed, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import type { Login } from "./login.ts";

export class SignInNeeded extends Error {
  constructor() {
    super("The sign-in ended. Sign in again.");
  }
}

interface Handlers {
  readonly authorize: (url: URL) => Promise<void>;
  readonly save: (login: Login) => Promise<void>;
  readonly state?: string;
}

export const makeProvider = (
  redirectUrl: string,
  saved: Partial<Pick<Login, "client" | "tokens">>,
  { authorize, save, state }: Handlers,
) => {
  let client: OAuthClientInformationMixed | undefined = saved.client;
  let tokens: OAuthTokens | undefined = saved.tokens;
  let verifier: string | undefined;
  let discovery: OAuthDiscoveryState | undefined;

  const login = (): Login | undefined => (client && tokens ? { redirectUrl, client, tokens } : undefined);

  const provider: OAuthClientProvider = {
    redirectUrl,
    clientMetadata: {
      client_name: "Starlight",
      redirect_uris: [redirectUrl],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    ...(state === undefined ? {} : { state: () => state }),
    clientInformation: () => client,
    saveClientInformation: (next) => {
      client = next;
    },
    tokens: () => tokens,
    saveTokens: (next) => {
      tokens = next;
      const current = login();
      return current ? save(current) : undefined;
    },
    redirectToAuthorization: authorize,
    saveCodeVerifier: (next) => {
      verifier = next;
    },
    codeVerifier: () => {
      if (verifier === undefined) throw new Error("The sign-in has no code verifier.");
      return verifier;
    },
    discoveryState: () => discovery,
    saveDiscoveryState: (next) => {
      discovery = next;
    },
    invalidateCredentials: (scope) => {
      if (scope === "all" || scope === "client") client = undefined;
      if (scope === "all" || scope === "tokens") tokens = undefined;
      if (scope === "all" || scope === "verifier") verifier = undefined;
      if (scope === "all" || scope === "discovery") discovery = undefined;
    },
  };

  return { provider, login };
};
