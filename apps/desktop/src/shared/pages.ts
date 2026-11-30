export const PAGE_SCHEME = "starlight-page";

export const PAGE_SANDBOX = "allow-scripts allow-forms";

export const pageUrl = (token: string) => `${PAGE_SCHEME}://${crypto.randomUUID()}/${token}`;

export const PageMessage = {
  height: "starlight:page-height",
  escape: "starlight:page-escape",
} as const;
