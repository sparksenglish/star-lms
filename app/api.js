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
  const LONG = new Set(["code", "media", "resume", "sync", "importUsers", "reportDoc"]);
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
  function callApi(action, data) {
    return once(action, data).catch(e => {
      if (e && e.error === "timeout" && QUIET.has(action)) return once(action, data);   // sent once more, quietly
      throw e;
    });
  }
  callApi.limits = limits;
  g.callApi = callApi;
})(typeof window !== "undefined" ? window : globalThis);
