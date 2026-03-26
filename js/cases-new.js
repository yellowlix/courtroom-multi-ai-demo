(function () {
  var form = document.getElementById("caseCreateForm");
  var err = document.getElementById("caseFormError");
  var submitBtn = document.getElementById("caseFormSubmit");

  if (!form) return;

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (err) err.textContent = "";
    var payload = {
      title: document.getElementById("fieldTitle").value.trim(),
      caseType: document.getElementById("fieldCaseType").value.trim() || "民事争议",
      summary: document.getElementById("fieldSummary").value.trim(),
      plaintiffClaim: document.getElementById("fieldPlaintiffClaim").value.trim(),
      defendantDirection: document.getElementById("fieldDefendantDirection").value.trim(),
      evidenceNotes: document.getElementById("fieldEvidence").value.trim(),
      caseText: document.getElementById("fieldCaseText").value.trim()
    };

    if (submitBtn) submitBtn.disabled = true;

    fetch("/api/cases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (r) {
        return r.json().then(function (data) {
          return { ok: r.ok, data: data };
        });
      })
      .then(function (_ref) {
        var ok = _ref.ok;
        var data = _ref.data;
        if (!ok) {
          if (err) err.textContent = data.error || "保存失败";
          return;
        }
        if (data.item && data.item.id) {
          window.location.href = "/courtroom?caseId=" + encodeURIComponent(data.item.id);
          return;
        }
        if (err) err.textContent = "响应异常";
      })
      .catch(function () {
        if (err) err.textContent = "网络错误";
      })
      .finally(function () {
        if (submitBtn) submitBtn.disabled = false;
      });
  });
})();
