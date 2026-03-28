/**
 * 当庭审/归档页在 /legacy/* 下以 iframe 嵌入 SPA 时：隐藏内嵌侧栏、修正站内跳转。
 */
(function () {
  if (typeof location === "undefined" || !location.pathname.startsWith("/legacy/")) {
    return;
  }
  window.__LEGACY_EMBED = true;
  document.documentElement.classList.add("court-legacy-embed");

  function legacyPath(path) {
    if (path === "/courtroom") return "/legacy/courtroom";
    if (path === "/review") return "/legacy/review";
    if (path === "/warcases") return "/legacy/warcases";
    return path;
  }

  function rewriteAnchors() {
    document.querySelectorAll("a[href]").forEach(function (a) {
      var h = a.getAttribute("href");
      if (!h || h.charAt(0) !== "/") return;
      try {
        var u = new URL(h, location.origin);
        var np = legacyPath(u.pathname);
        if (np !== u.pathname) {
          a.setAttribute("href", np + u.search + u.hash);
        }
      } catch (e) {
        /* ignore */
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", rewriteAnchors);
  } else {
    rewriteAnchors();
  }
})();
