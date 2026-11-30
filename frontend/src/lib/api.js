import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'https://backend-beige-two-93.vercel.app/api',
  timeout: 15_000,
});

const responseCache = new Map();
const pendingGets = new Map();
const cacheGenerations = new Map();

api.getCached = (path, config = {}, ttlMs = 60_000) => {
  const params = config.params || {};
  const key = `${path}?${new URLSearchParams(Object.entries(params).sort(([a], [b]) => a.localeCompare(b))).toString()}`;
  const cached = responseCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.response);
  if (pendingGets.has(key)) return pendingGets.get(key);

  const generation = cacheGenerations.get(path) || 0;
  const request = api.get(path, config)
    .then((response) => {
      if ((cacheGenerations.get(path) || 0) === generation) {
        responseCache.set(key, { response, expiresAt: Date.now() + ttlMs });
      }
      return response;
    })
    .finally(() => {
      if (pendingGets.get(key) === request) pendingGets.delete(key);
    });
  pendingGets.set(key, request);
  return request;
};

api.invalidateCache = (pathPrefix) => {
  cacheGenerations.set(pathPrefix, (cacheGenerations.get(pathPrefix) || 0) + 1);
  for (const key of responseCache.keys()) if (key.startsWith(`${pathPrefix}?`)) responseCache.delete(key);
  for (const key of pendingGets.keys()) if (key.startsWith(`${pathPrefix}?`)) pendingGets.delete(key);
};
