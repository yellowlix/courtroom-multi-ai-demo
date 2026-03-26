/**
 * 左侧 PRD 六模块导航：展开 / 收起，状态持久化。
 * Superdesign 项目 ID（设计规划对齐）：7d70a532-bc65-4d13-8519-72ce54221063
 */
(function () {
  var rail = document.getElementById("appRail");
  var toggle = document.getElementById("appRailToggle");
  if (!rail || !toggle) return;

  var storageKey = "court_app_rail_collapsed";

  function apply(collapsed) {
    rail.classList.toggle("app-rail--collapsed", collapsed);
    toggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
    toggle.setAttribute("aria-label", collapsed ? "展开主导航" : "收起主导航");
    document.documentElement.dataset.appRailCollapsed = collapsed ? "1" : "0";
  }

  try {
    apply(localStorage.getItem(storageKey) === "1");
  } catch (e) {
    apply(false);
  }

  toggle.addEventListener("click", function () {
    var collapsed = !rail.classList.contains("app-rail--collapsed");
    apply(collapsed);
    try {
      localStorage.setItem(storageKey, collapsed ? "1" : "0");
    } catch (err) {}
  });
})();
