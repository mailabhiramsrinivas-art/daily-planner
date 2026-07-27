/* share.js — turns a self-contained localStorage app into a shareable one.
 *
 * Each app sets window.__SHARE_CFG__ = { app, prefix } and exposes its main
 * IIFE as window.__APP_MAIN__ (a function that is NOT auto-invoked). This
 * controller decides how the app's storage behaves, then boots it:
 *   - local mode:  no ?s= in URL -> reads/writes the visitor's own localStorage
 *   - view  mode:  ?s=<id>, not the creator -> read-only copy from the server
 *   - edit  mode:  ?s=<id>, creator (has edit key) -> edits sync to the server
 */
(function () {
  var CFG = window.__SHARE_CFG__ || {};
  var PREFIX = CFG.prefix;
  var APP = CFG.app;
  var API = "/api/schedules";

  function isKey(k) { return typeof k === "string" && k.indexOf(PREFIX) === 0; }

  var mode = "local";     // 'local' | 'view' | 'edit'
  var backing = null;     // shared modes: { key: "jsonString" }
  var sid = null;
  var editKey = null;

  // ---- storage interception (only for this app's prefixed keys) ----
  var realGet = Storage.prototype.getItem;
  var realSet = Storage.prototype.setItem;
  var realRemove = Storage.prototype.removeItem;
  var LS = window.localStorage;

  Storage.prototype.getItem = function (k) {
    if (this === LS && isKey(k)) {
      if (mode === "local") return realGet.call(this, k);
      return backing && k in backing ? backing[k] : null;
    }
    return realGet.call(this, k);
  };
  Storage.prototype.setItem = function (k, v) {
    if (this === LS && isKey(k)) {
      if (mode === "local") { realSet.call(this, k, v); return; }
      if (mode === "view") return;              // read-only
      backing[k] = String(v); scheduleSync();   // edit
      return;
    }
    return realSet.call(this, k, v);
  };
  Storage.prototype.removeItem = function (k) {
    if (this === LS && isKey(k)) {
      if (mode === "local") { realRemove.call(this, k); return; }
      if (mode === "view") return;
      delete backing[k]; scheduleSync();
      return;
    }
    return realRemove.call(this, k);
  };

  function snapshot() {
    var out = {};
    if (mode === "local") {
      for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (isKey(k)) out[k] = realGet.call(LS, k); }
    } else {
      for (var k2 in backing) if (isKey(k2)) out[k2] = backing[k2];
    }
    return out;
  }

  // ---- server sync (edit mode) ----
  var syncTimer = null, syncing = false, dirty = false;
  function scheduleSync() {
    dirty = true; setStatus("Saving…");
    clearTimeout(syncTimer);
    syncTimer = setTimeout(pushNow, 700);
  }
  async function pushNow() {
    if (syncing) { return; }
    syncing = true; dirty = false;
    try {
      var res = await fetch(API + "/" + encodeURIComponent(sid), {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data: snapshot(), editKey: editKey }),
      });
      if (res.ok) setStatus("Saved"); else setStatus("Save failed");
    } catch (e) { setStatus("Offline — will retry"); dirty = true; }
    syncing = false;
    if (dirty) scheduleSync();
  }

  // ---- tiny UI helpers ----
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var a in attrs) e.setAttribute(a, attrs[a]);
    if (html != null) e.innerHTML = html;
    return e;
  }
  function setStatus(t) { var s = document.getElementById("shareStatus"); if (s) s.textContent = t; }
  function boot() { if (typeof window.__APP_MAIN__ === "function") window.__APP_MAIN__(); }

  function overlay(show) {
    var o = document.getElementById("shareLoading");
    if (show) {
      if (!o) {
        o = el("div", { id: "shareLoading" });
        o.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(245,234,216,.9);font:16px/1.4 system-ui,sans-serif;color:#645c50;";
        o.textContent = "Loading schedule…";
        document.body.appendChild(o);
      }
    } else if (o) { o.remove(); }
  }

  function shareUrl() { return location.origin + "/s/" + sid; }

  function copyLink(btn) {
    var url = shareUrl();
    var done = function () { var t = btn.textContent; btn.textContent = "Link copied ✓"; setTimeout(function () { btn.textContent = t; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { prompt("Copy your link:", url); });
    else prompt("Copy your link:", url);
  }

  async function saveAndShare(btn) {
    btn.disabled = true; var orig = btn.textContent; btn.textContent = "Saving…";
    try {
      var res = await fetch(API, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ app: APP, data: snapshot() }),
      });
      if (!res.ok) throw new Error("save failed");
      var out = await res.json();
      realSet.call(LS, "shareedit_" + out.id, out.editKey); // remember we own it
      location.href = "/s/" + out.id;                        // reload into edit mode
    } catch (e) {
      btn.disabled = false; btn.textContent = orig;
      alert("Couldn't save right now. Please try again.");
    }
  }

  function controls() {
    var host = document.getElementById("shareControls");
    if (!host) return;
    host.innerHTML = "";
    if (mode === "local") {
      var b = el("button", { type: "button", class: "share-btn share-btn-primary" }, "⬆ Save &amp; get link");
      b.onclick = function () { saveAndShare(b); };
      host.appendChild(b);
    } else if (mode === "edit") {
      var copy = el("button", { type: "button", class: "share-btn" }, "🔗 Copy link");
      copy.onclick = function () { copyLink(copy); };
      var nw = el("button", { type: "button", class: "share-btn" }, "＋ New");
      nw.onclick = function () { location.href = location.pathname; };
      var st = el("span", { id: "shareStatus", class: "share-status" }, "Saved");
      host.appendChild(copy); host.appendChild(nw); host.appendChild(st);
    } else { // view
      var mk = el("button", { type: "button", class: "share-btn share-btn-primary" }, "＋ Make your own");
      mk.onclick = function () { location.href = location.pathname; };
      host.appendChild(mk);
    }
  }

  function banner(text) {
    var b = el("div", { id: "shareBanner" }, text);
    b.style.cssText = "position:sticky;top:0;z-index:50;padding:9px 16px;text-align:center;font:13.5px/1.4 system-ui,sans-serif;background:#201e1d;color:#f5ead8;";
    document.body.insertBefore(b, document.body.firstChild);
  }

  // ---- boot sequence ----
  (async function () {
    var params = new URLSearchParams(location.search);
    sid = params.get("s");

    if (!sid) {                 // local, blank-start
      mode = "local";
      boot();
      controls();
      return;
    }

    overlay(true);
    var rec = null;
    try {
      var res = await fetch(API + "/" + encodeURIComponent(sid));
      if (res.ok) rec = await res.json();
    } catch (e) {}
    if (!rec) { overlay(false); mode = "local"; boot(); controls(); banner("That shared link couldn’t be found — here’s a blank planner instead."); return; }
    if (rec.app && rec.app !== APP) { location.replace("/" + rec.app + ".html?s=" + encodeURIComponent(sid)); return; }

    backing = rec.data || {};
    editKey = realGet.call(LS, "shareedit_" + sid);
    mode = editKey ? "edit" : "view";

    boot();
    overlay(false);
    document.body.classList.add(mode === "edit" ? "share-edit" : "share-view");
    if (mode === "view") banner("👁 You’re viewing a shared schedule — read-only.");
    controls();
  })();
})();
