(function () {
  var empty = document.getElementById("casesEmpty");
  var tbody = document.getElementById("casesTableBody");
  var table = document.getElementById("casesTable");

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    return isNaN(d.getTime()) ? iso : d.toLocaleString("zh-CN");
  }

  fetch("/api/cases")
    .then(function (r) {
      return r.json();
    })
    .then(function (data) {
      var items = data.items || [];
      if (!items.length) {
        if (table) table.hidden = true;
        empty.hidden = false;
        empty.textContent = "暂无案件。点击右上角「新建案件」录入案情。";
        tbody.innerHTML = "";
        return;
      }
      if (table) table.hidden = false;
      empty.hidden = true;
      tbody.innerHTML = items
        .map(function (it) {
          var open = "/courtroom?caseId=" + encodeURIComponent(it.id);
          return (
            "<tr>" +
            "<td class=\"text-ink font-medium\">" +
            esc(it.title) +
            "</td>" +
            "<td class=\"text-muted\">" +
            esc(it.caseType) +
            "</td>" +
            "<td class=\"text-muted text-[13px]\">" +
            fmtDate(it.createdAt) +
            "</td>" +
            "<td class=\"text-right whitespace-nowrap\">" +
            "<a class=\"text-accent font-bold text-[13px] hover:underline\" href=\"" +
            esc(open) +
            "\">去庭审</a>" +
            "</td>" +
            "</tr>"
          );
        })
        .join("");
    })
    .catch(function () {
      if (table) table.hidden = true;
      if (empty) {
        empty.hidden = false;
        empty.textContent = "无法加载案件列表，请确认本机已启动服务。";
      }
    });
})();
