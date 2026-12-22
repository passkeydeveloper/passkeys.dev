export async function onRequestPost({ request }) {
  const proxied = new Request(request);
  proxied.headers.delete("cookie");
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) proxied.headers.set("X-Forwarded-For", ip);
  return fetch("https://plausible.io/api/event", proxied);
}
