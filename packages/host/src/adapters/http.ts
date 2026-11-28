const REQUEST_TIMEOUT_MS = 10_000;

export const fetchText = async (url: string, signal?: AbortSignal) => {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const response = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  if (!response.ok) throw new Error(`Couldn't download ${url} (HTTP ${response.status}).`);
  return response.text();
};
