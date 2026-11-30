import { LocalSource } from "@starlight/contracts";
import { type FileClaim, verifyFileToken } from "@starlight/host/file-token";
import { type Protocol, protocol } from "electron";

export interface LocalFile extends Omit<FileClaim, "ref"> {
  readonly path: string;
}

const localFileOf = ({ ref, ...file }: FileClaim): LocalFile | null =>
  ref.source === LocalSource ? { ...file, path: ref.id } : null;

export const verifyLocalFile = (key: Buffer, token: string) => {
  const claim = verifyFileToken(key, token);
  return claim && localFileOf(claim);
};

export const serveLocalFiles = (
  scheme: string,
  key: Buffer,
  serve: (file: LocalFile, request: Request) => Promise<Response>,
  handler: Protocol = protocol,
) =>
  handler.handle(scheme, (request) => {
    const claim = verifyFileToken(key, new URL(request.url).pathname.slice(1));
    if (!claim) return new Response(null, { status: 403 });
    const file = localFileOf(claim);
    if (!file) return new Response(null, { status: 404 });
    return serve(file, request).catch(() => new Response(null, { status: 404 }));
  });
