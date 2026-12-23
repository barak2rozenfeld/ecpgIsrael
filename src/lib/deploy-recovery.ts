export const DEPLOY_RELOAD_KEY = "dh-deploy-reload";
export const DEPLOY_RELOAD_PARAM = "_r";

declare global {
  interface Window {
    __dhReloadFresh?: () => void;
  }
}

/** Tiny inline script so recovery still runs if hashed JS chunks fail to load. */
export const DEPLOY_RECOVERY_SCRIPT = `(function(){
  var KEY=${JSON.stringify(DEPLOY_RELOAD_KEY)};
  var PARAM=${JSON.stringify(DEPLOY_RELOAD_PARAM)};
  function readState(){
    try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) { return null; }
  }
  function canReload(){
    var now = Date.now();
    var state = readState();
    if (state && now - state.at < 20000 && state.count >= 2) return false;
    return true;
  }
  function markReload(){
    var now = Date.now();
    var state = readState();
    var count = state && now - state.at < 60000 ? (state.count || 0) + 1 : 1;
    try { sessionStorage.setItem(KEY, JSON.stringify({ at: now, count: count })); } catch (e) {}
  }
  function reloadFresh(){
    if (!canReload()) return;
    markReload();
    try {
      var url = new URL(window.location.href);
      url.searchParams.set(PARAM, String(Date.now()));
      window.location.replace(url.toString());
    } catch (e) {
      window.location.reload();
    }
  }
  window.__dhReloadFresh = reloadFresh;
  window.addEventListener("error", function(event){
    var target = event && event.target;
    if (!target || target === window) return;
    var url = target.src || target.href || "";
    if (typeof url === "string" && url.indexOf("/_next/static/") !== -1) reloadFresh();
  }, true);
  window.addEventListener("unhandledrejection", function(event){
    var reason = event && event.reason;
    var message = "";
    if (typeof reason === "string") message = reason;
    else if (reason && reason.message) message = String(reason.message);
    if (/ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(message)) {
      reloadFresh();
    }
  });
})();`;
