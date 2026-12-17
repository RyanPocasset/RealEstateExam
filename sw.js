// Decrypts the RI Real Estate Exam Prep app in the browser after sign-in; the key is kept in this browser for 12 hours.
const TYPES = {html: "text/html; charset=utf-8", json: "application/json", png: "image/png", jpg: "image/jpeg", js: "text/javascript", css: "text/css", svg: "image/svg+xml"};
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
let K = null;
const idb = () => new Promise((ok, no) => { const r = indexedDB.open("pplt-gate-realestate", 1); r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function key(){
  if (K && Date.now() - K.t < 12*3600e3) return K.k;
  const db = await idb(), v = await new Promise(ok => { const r = db.transaction("k").objectStore("k").get("key"); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
  if (!v || Date.now() - v.t > 12*3600e3) return null;
  K = {k: await crypto.subtle.importKey("raw", v.raw, "AES-GCM", false, ["decrypt"]), t: v.t}; return K.k;
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url), scope = new URL(self.registration.scope), app = scope.pathname + "app/";
  if (u.origin !== scope.origin || !u.pathname.startsWith(app)) return;
  e.respondWith((async () => {
    const k = await key(); if (!k) return Response.redirect(scope.href, 302);
    const rel = decodeURIComponent(u.pathname.slice(app.length)) || "index.html";
    const r = await fetch(new URL("enc/" + rel + ".bin", scope.href), {cache: "no-cache"});
    if (!r.ok) return new Response("Not found", {status: 404});
    const buf = new Uint8Array(await r.arrayBuffer());
    let pt; try { pt = await crypto.subtle.decrypt({name: "AES-GCM", iv: buf.slice(0, 12)}, k, buf.slice(12)); } catch (x) { return Response.redirect(scope.href, 302); }
    return new Response(pt, {headers: {"Content-Type": TYPES[rel.split(".").pop().toLowerCase()] || "application/octet-stream", "Content-Length": String(pt.byteLength)}});
  })());
});
