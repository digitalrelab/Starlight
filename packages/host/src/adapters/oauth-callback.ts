import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Effect } from "effect";
import { attempt } from "#adapters/error.ts";

const HOST = "127.0.0.1";
const PATH = "/callback";

const PAGE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="color-scheme" content="light dark">
<title>Starlight</title>
<body style="display:grid;place-items:center;min-height:100vh;margin:0;font:16px system-ui">
<p>You can close this tab and go back to Starlight.</p>
</body>
</html>`;

const listen = async () => {
  const state = randomBytes(32).toString("base64url");
  const code = Promise.withResolvers<string | null>();
  const server = createServer(({ method, url }, response) => {
    const target = URL.parse(url ?? "", `http://${HOST}`);
    if (method !== "GET" || target?.pathname !== PATH || target.searchParams.get("state") !== state) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": "text/html", connection: "close" }).end(PAGE);
    code.resolve(target.searchParams.get("code"));
  });
  server.listen(0, HOST);
  await once(server, "listening");
  server.on("error", () => code.resolve(null));
  const { port } = server.address() as AddressInfo;
  return {
    state,
    redirectUri: `http://${HOST}:${port}${PATH}`,
    code: code.promise,
    close: () => server.close(),
  };
};

export const listenForCallback = Effect.acquireRelease(attempt(listen), ({ close }) => Effect.sync(close));
