const REQUEST_TIMEOUT_MS = 10_000;

export const fetchText = async (url: string) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Couldn't download ${url} (HTTP ${response.status}).`);
  return response.text();
};
