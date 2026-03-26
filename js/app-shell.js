/**
 * 多页壳：根据 pathname 标注当前路由，供 CSS / 导航使用。
 * 庭审大厅: /courtroom → body[data-app-page="courtroom"]（GET / 会 302 到 /courtroom）
 * 庭审归档: /review → body[data-app-page="review"]
 * 战例库: /warcases → body[data-app-page="warcases"]
 * 案件中心: /cases、/cases/new → body[data-app-page="cases"]
 */
(function () {
  var path = window.location.pathname || "/";
  if (path.length > 1 && path.endsWith("/")) {
    path = path.slice(0, -1);
  }
  document.documentElement.dataset.appRoute = path;
  var page = "courtroom";
  if (path === "/review") page = "review";
  else if (path === "/warcases") page = "warcases";
  else if (path === "/cases" || path === "/cases/new") page = "cases";
  document.body.dataset.appPage = page;
})();
