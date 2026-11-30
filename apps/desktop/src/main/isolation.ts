import type { Session, WebContents } from "electron";

const UNREACHABLE_PROXY = "http://127.0.0.1:1";

export const isolateSession = (target: Session, allowsPermissions: (isMainFrame: boolean) => boolean) => {
  target.setPermissionRequestHandler((_contents, _permission, decide, { isMainFrame }) =>
    decide(allowsPermissions(isMainFrame)),
  );
  target.setPermissionCheckHandler((_contents, _permission, _origin, { isMainFrame }) =>
    allowsPermissions(isMainFrame),
  );
  return target.setProxy({ mode: "fixed_servers", proxyRules: UNREACHABLE_PROXY });
};

export const isolateContents = (contents: WebContents) =>
  contents.setWebRTCIPHandlingPolicy("disable_non_proxied_udp");
