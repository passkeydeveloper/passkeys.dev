export async function onRequestGet(context) {
  const cache = caches.default;
  let response = await cache.match(context.request);
  if (!response) {
    response = await fetch("https://plausible.io/js/pa-aaJfz2Filh_KpPMGR-p3T.js");
    if (response.ok) {
      context.waitUntil(cache.put(context.request, response.clone()));
    }
  }
  return response;
}
