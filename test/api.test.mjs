/* Tests for app/api.js (run: node --test). No real server: fetch is replaced. */
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const SRC = readFileSync(new URL("../app/api.js", import.meta.url), "utf8");
function load(fetchFn, extra = {}) {
  const g = { fetch: fetchFn, AbortController, setTimeout, clearTimeout, JSON, Promise, Set, STAR_API: "https://api.test", TOKEN: "tok123", ...extra };
  g.globalThis = g; vm.createContext(g); vm.runInContext(SRC, g);
  g.callApi.limits.short = 40; g.callApi.limits.long = 400;   // shorter waits for the tests
  return g;
}
const reply = o => new Response(JSON.stringify(o));
const slow = ms => (url, init) => new Promise((ok, no) => { const t = setTimeout(() => ok(reply({ ok: true, data: "late" })), ms); init.signal.addEventListener("abort", () => { clearTimeout(t); no(new DOMException("aborted", "AbortError")); }); });

test("sends the same request as before and returns data", async () => {
  let sent;
  const g = load(async (url, init) => { sent = { url, body: JSON.parse(init.body) }; return reply({ ok: true, data: { x: 1 } }); }, { APP_BUILD: "b1" });
  assert.deepEqual({ ...(await g.callApi("login", { email: "a@example.com" })) }, { x: 1 });
  assert.equal(sent.url, "https://api.test/api");
  assert.deepEqual(sent.body, { action: "login", token: "tok123", data: { email: "a@example.com" }, build: "b1" });
});

test("server errors come back as before", async () => {
  const g = load(async () => reply({ ok: false, error: "login", message: "That password isn't right." }));
  await assert.rejects(g.callApi("login", {}), e => e.error === "login" && e.message === "That password isn't right.");
  const h = load(async () => new Response("<html>oops</html>", { status: 502 }));
  await assert.rejects(h.callApi("login", {}), e => e.error === "server" && /unexpected reply/.test(e.message));
});

test("after the time limit: the button works again, with the 2 Nov messages", async () => {
  const g = load(slow(200));
  await assert.rejects(g.callApi("codeRequest", {}), e => e.error === "timeout" && e.message === "Check your email (and spam folder) for the code. If nothing arrives within a minute, try again.");
  await assert.rejects(g.callApi("attempt", {}), e => e.message === "Your answers are still here: wait a moment, then press Submit answers again.");
  await assert.rejects(g.callApi("task", {}), e => e.message === "Wait a moment, then reload the page: what you sent may already be saved.");
});

test("long jobs keep the longer limit", async () => {
  const g = load(slow(150));
  for (const a of ["code", "media", "resume", "sync", "importUsers", "reportDoc"]) assert.equal(await g.callApi(a, {}), "late");
});

test("slow background saves are sent once more, quietly", async () => {
  let n = 0;
  const g = load((url, init) => (++n === 1 ? slow(200)(url, init) : Promise.resolve(reply({ ok: true, data: "saved" }))));
  assert.equal(await g.callApi("progress", {}), "saved"); assert.equal(n, 2);
  const h = load(slow(200));
  await assert.rejects(h.callApi("log", {}), e => e.error === "timeout" && e.silent === true && e.message === "");
});

test("no connection", async () => {
  const g = load(async () => { throw new TypeError("Failed to fetch"); });
  await assert.rejects(g.callApi("join", {}), e => e.error === "network" && e.message === "Can't reach the server. Check your connection and try again.");
  const h = load(async () => { throw new TypeError("Failed to fetch"); }, { navigator: { onLine: false } });
  await assert.rejects(h.callApi("join", {}), e => e.message === "You're offline. Connect to the internet, then try again.");
});
