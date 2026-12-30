/* STAR LMS - requests from the app to the STAR server (the Cloudflare Worker).
 * callApi(action, data) works as before: same actions, same replies ({ ok, data } or { error, message }), but over
 * fetch instead of google.script.run. Phase 3 loads this file in place of the callApi in Index.
 *
 * Includes the 2 Nov 2026 fix (build bb790f27): no more endless "Submitting..." / "Sending...".
 * - After 60 seconds without a reply the request stops, so the button works again, with a message saying what to do.
 * - Long jobs (loading the app, slides/audio, resuming a sign-in, sync, imports, report Docs) keep 6 minutes.
 * - Slow background saves (module progress, activity log) show no message and are simply sent once more.
 * (The other half, a safe double test submit, is on the server: the same attempt sent twice returns the saved result.)
 */
(function (g) {
  "use strict";
  const LONG = new Set(["code", "media", "resume", "sync", "importUsers", "reportDoc", "repEmail", "manage", "practiceOpen", "practiceDo"]);
  const QUIET = new Set(["progress", "log"]);
  const MSG = {
    codeRequest: "Check your email (and spam folder) for the code. If nothing arrives within a minute, try again.",
    attempt: "Your answers are still here: wait a moment, then press Submit answers again.",
    other: "Wait a moment, then reload the page: what you sent may already be saved."
  };
  const limits = { short: 60e3, long: 6 * 60e3 };

  function timedOut(action) {
    return QUIET.has(action) ? { error: "timeout", silent: true, message: "" } : { error: "timeout", message: MSG[action] || MSG.other };
  }
  async function once(action, data) {
    const ctl = new AbortController(), ms = LONG.has(action) ? limits.long : limits.short;
    const timer = setTimeout(() => ctl.abort(), ms);
    let text;
    try {
      const res = await g.fetch((g.STAR_API || "") + "/api", {
        method: "POST", headers: { "content-type": "application/json" }, signal: ctl.signal, cache: "no-store",
        body: JSON.stringify({ action, token: g.TOKEN || null, data: data || {}, build: typeof g.APP_BUILD !== "undefined" ? g.APP_BUILD : null })
      });
      text = await res.text();
    } catch (e) {
      if (ctl.signal.aborted) throw timedOut(action);
      if (g.navigator && g.navigator.onLine === false) throw { error: "network", message: "You're offline. Connect to the internet, then try again." };
      throw { error: "network", message: "Can't reach the server. Check your connection and try again." };
    } finally { clearTimeout(timer); }
    let r;
    try { r = JSON.parse(text); } catch (e) { throw { error: "server", message: "The server sent an unexpected reply. Please try again." }; }
    if (r && r.ok) return r.data;
    throw r || { error: "server", message: "The server sent an unexpected reply. Please try again." };
  }
  /* The course content is kept on the device: the app says which version it has (cv), and the server sends the content
     only when it changed. Sign-ins and reloads then carry just the person's own data. */
  const BOOT = new Set(["login", "resume", "codeLogin"]), CKEY = "starlms.content";
  const kept = () => { try { return JSON.parse(g.localStorage.getItem(CKEY) || "null"); } catch (e) { return null; } };
  const practice = () => /^pc/.test(g.TOKEN || "");   // a practice copy (AppPractice) is loaded whole, so the kept content stays the real one
  function withContent(action, data) {
    if (!BOOT.has(action) || practice()) return data;
    const k = kept();
    return k && k.v ? Object.assign({}, data, { cv: k.v }) : data;
  }
  function fillContent(action, out) {
    if (!BOOT.has(action) || !out || !out.contentVersion || practice()) return out;
    if (out.content == null) { const k = kept(); if (k && k.v === out.contentVersion) out.content = k.c; }
    else { try { g.localStorage.setItem(CKEY, JSON.stringify({ v: out.contentVersion, c: out.content })); } catch (e) { } }
    return out;
  }
  /* 27 Dec 2026: a thin bar at the top when a request someone waits for takes longer than 0.4 s (not the quiet saves). */
  let waiting = 0, barT = null;
  function slow(on) {
    if (!g.document) return;
    let b = g.document.getElementById("slowbar");
    if (!b && on) { b = g.document.createElement("div"); b.id = "slowbar"; b.setAttribute("role", "progressbar"); b.setAttribute("aria-label", "Working"); g.document.body.appendChild(b); }
    if (b) b.classList.toggle("on", !!on);
  }
  function track(action, p) {
    if (QUIET.has(action)) return p;
    waiting++; if (!barT) barT = setTimeout(() => { barT = null; if (waiting > 0) slow(true); }, 400);
    const done = () => { waiting = Math.max(0, waiting - 1); if (!waiting) { clearTimeout(barT); barT = null; slow(false); } };
    p.then(done, done); return p;
  }
  function callApi(action, data) { return track(action, callApi0(action, data)); }
  function callApi0(action, data) {
    const d = withContent(action, data);
    return once(action, d).catch(e => {
      if (e && e.error === "timeout" && QUIET.has(action)) return once(action, d);   // sent once more, quietly
      throw e;
    }).then(out => {
      if (BOOT.has(action) && out && out.content == null && out.contentVersion) {   // kept copy missing or unreadable: ask for it
        const f = fillContent(action, out);
        if (f.content == null) return once(action, data).then(o => fillContent(action, o));
        return f;
      }
      return fillContent(action, out);
    });
  }
  callApi.limits = limits;
  g.callApi = callApi;
})(typeof window !== "undefined" ? window : globalThis);
