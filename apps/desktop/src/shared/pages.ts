export const PAGE_SCHEME = "starlight-page";

export const pageUrl = (token: string) => `${PAGE_SCHEME}://${crypto.randomUUID()}/${token}`;

export const PageMessage = {
  height: "starlight:page-height",
  escape: "starlight:page-escape",
} as const;
