import { AvatarColor, AvatarSymbol, type StarchiveAccount, type StarchiveStatus } from "@starlight/contracts";
import { Option, Schema } from "effect";
import type { Endpoints } from "./environments.ts";
import { DEACTIVATED } from "./statuses.ts";

const REQUEST_TIMEOUT_MS = 10_000;
const SCOPES = "profile email offline_access";
const UNAUTHORIZED = 401;

const decodeTokens = Schema.decodeUnknownPromise(
  Schema.Struct({ access_token: Schema.String, refresh_token: Schema.optionalKey(Schema.String) }),
);
const decodeUser = Schema.decodeUnknownPromise(
  Schema.Struct({ id: Schema.String, name: Schema.String, email: Schema.String, avatar: Schema.Unknown }),
);
const glyph = { color: Schema.NullOr(AvatarColor) };
const StarchiveAvatar = Schema.Union([
  Schema.TaggedStruct("Image", { url: Schema.String }),
  Schema.TaggedStruct("Emoji", { ...AvatarSymbol.cases.Emoji.fields, ...glyph }),
  Schema.TaggedStruct("Icon", { ...AvatarSymbol.cases.Icon.fields, ...glyph }),
]);
const decodeAvatar = Schema.decodeUnknownOption(StarchiveAvatar);
const isInvalidGrant = Schema.is(Schema.Struct({ error: Schema.Literal("invalid_grant") }));
const isDeactivated = Schema.is(Schema.Struct({ _tag: Schema.Literal("UserDeactivated") }));

export interface Login {
  readonly refreshToken: string;
  readonly accessToken?: string;
}

interface Grant {
  readonly code: string;
  readonly verifier: string;
  readonly redirectUri: string;
}

interface Authorization {
  readonly state: string;
  readonly challenge: string;
  readonly redirectUri: string;
}

export class LoginEnded extends Error {}

const readError = (response: Response): Promise<unknown> => response.json().catch(() => null);

const unexpected = ({ url, status }: Response) =>
  new Error(`${new URL(url).pathname} returned HTTP ${status}`);

type AccountAvatar = Pick<StarchiveAccount, "image" | "symbol" | "color">;

const NO_AVATAR: AccountAvatar = { image: null, symbol: null, color: null };

const avatarOf = (avatar: typeof StarchiveAvatar.Type, origin: string): AccountAvatar => {
  switch (avatar._tag) {
    case "Image":
      return { ...NO_AVATAR, image: new URL(avatar.url, origin).href };
    case "Emoji":
      return { image: null, symbol: { _tag: "Emoji", emoji: avatar.emoji }, color: avatar.color };
    case "Icon":
      return { image: null, symbol: { _tag: "Icon", name: avatar.name }, color: avatar.color };
  }
};

// A malformed avatar falls back to initials instead of failing the whole check.
const accountOf = async (response: Response, origin: string): Promise<StarchiveAccount> => {
  const { avatar, ...user } = await decodeUser(await response.json());
  return {
    ...user,
    ...Option.match(decodeAvatar(avatar), { onNone: () => NO_AVATAR, onSome: (it) => avatarOf(it, origin) }),
  };
};

export const makeApi = ({ clerk, clientId, accounts }: Endpoints) => {
  const post = (path: string, fields: Readonly<Record<string, string>>) =>
    fetch(`${clerk}${path}`, {
      method: "POST",
      body: new URLSearchParams({ client_id: clientId, ...fields }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

  const requestTokens = async (fields: Readonly<Record<string, string>>) => {
    const response = await post("/oauth/token", fields);
    if (response.ok) return decodeTokens(await response.json());
    throw isInvalidGrant(await readError(response)) ? new LoginEnded() : unexpected(response);
  };

  const revokeToken = async (token: string) => {
    const response = await post("/oauth/token/revoke", { token });
    if (!response.ok) throw unexpected(response);
  };

  return {
    authorizeUrl: ({ state, challenge, redirectUri }: Authorization) =>
      `${clerk}/oauth/authorize?${new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: SCOPES,
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
      }).toString()}`,

    exchange: async ({ code, verifier, redirectUri }: Grant): Promise<Login> => {
      const tokens = await requestTokens({
        grant_type: "authorization_code",
        code,
        code_verifier: verifier,
        redirect_uri: redirectUri,
      });
      if (tokens.refresh_token === undefined) throw new Error("Clerk didn't return a refresh token");
      return { accessToken: tokens.access_token, refreshToken: tokens.refresh_token };
    },

    refresh: async (refreshToken: string) => {
      const tokens = await requestTokens({ grant_type: "refresh_token", refresh_token: refreshToken });
      return { accessToken: tokens.access_token, refreshToken: tokens.refresh_token ?? refreshToken };
    },

    revoke: async ({ accessToken, refreshToken }: Login) => {
      if (accessToken !== undefined) await revokeToken(accessToken);
      await revokeToken(refreshToken);
    },

    readStatus: async (accessToken: string): Promise<StarchiveStatus | null> => {
      const response = await fetch(`${accounts}/user`, {
        headers: { authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (response.status === UNAUTHORIZED) return null;
      if (response.ok) return { _tag: "Ready", account: await accountOf(response, accounts) };
      if (isDeactivated(await readError(response))) return DEACTIVATED;
      throw unexpected(response);
    },
  };
};
