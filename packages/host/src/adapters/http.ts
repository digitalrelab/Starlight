const REQUEST_TIMEOUT_MS = 10_000;

export const fetchOk = async (url: string, init: RequestInit) => {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`Couldn't download ${url} (HTTP ${response.status}).`);
  return response;
};

export const fetchText = async (url: string, signal?: AbortSignal) => {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const response = await fetchOk(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  return response.text();
};
