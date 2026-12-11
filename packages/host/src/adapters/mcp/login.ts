import { discoverOAuthServerInfo } from "@modelcontextprotocol/sdk/client/auth.js";
import {
  OAuthClientInformationFullSchema,
  OAuthClientInformationSchema,
  OAuthTokensSchema,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import { Option, Redacted } from "effect";
import * as z from "zod/v4";

const Login = z.object({
  redirectUrl: z.string(),
  client: z.union([OAuthClientInformationFullSchema, OAuthClientInformationSchema]),
  tokens: OAuthTokensSchema,
});
export type Login = z.infer<typeof Login>;

export const encodeLogin = (login: Login) => Redacted.make(JSON.stringify(login));

export const decodeLogin = (saved: Redacted.Redacted): Option.Option<Login> => {
  try {
    const parsed = Login.safeParse(JSON.parse(Redacted.value(saved)));
    return parsed.success ? Option.some(parsed.data) : Option.none();
  } catch {
    return Option.none();
  }
};

export const revokeLogin = async (serverUrl: URL, { client, tokens }: Login, signal: AbortSignal) => {
  const fetchFn: typeof fetch = (url, init) => fetch(url, { ...init, signal });
  const { authorizationServerMetadata } = await discoverOAuthServerInfo(serverUrl, { fetchFn });
  const endpoint =
    authorizationServerMetadata && "revocation_endpoint" in authorizationServerMetadata
      ? authorizationServerMetadata.revocation_endpoint
      : undefined;
  if (endpoint === undefined) return;
  const body = new URLSearchParams({
    token: tokens.refresh_token ?? tokens.access_token,
    client_id: client.client_id,
  });
  if (client.client_secret !== undefined) body.set("client_secret", client.client_secret);
  const response = await fetchFn(endpoint, { method: "POST", body });
  if (!response.ok) throw new Error(`Revoking the login failed with status ${response.status}`);
};
