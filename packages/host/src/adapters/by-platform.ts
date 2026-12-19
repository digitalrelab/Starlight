export const byPlatform = <A>({ darwin, win32 }: { readonly darwin: A; readonly win32: A }) =>
  process.platform === "win32" ? win32 : darwin;
