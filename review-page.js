(() => {
  const STORAGE = {
    locale: "court_ui_locale_v1",
    latestReview: "court_review_snapshot_v1",
    archive: "court_review_archive_v1"
  };

  const refs = {
    reviewEyebrow: document.getElementById("reviewEyebrow"),
    reviewPageTitle: document.getElementById("reviewPageTitle"),
    headerConfigLabel: document.getElementById("headerConfigLabel"),
    headerConfigMeta: document.getElementById("headerConfigMeta"),
    workspaceNavLink: document.getElementById("workspaceNavLink"),
    reviewNavLabel: document.getElementById("reviewNavLabel"),
    archiveCountMeta: document.getElementById("archiveCountMeta"),
    archiveModeMeta: document.getElementById("archiveModeMeta"),
    archiveRailEyebrow: document.getElementById("archiveRailEyebrow"),
    archiveRailTitle: document.getElementById("archiveRailTitle"),
    archiveRailHint: document.getElementById("archiveRailHint"),
    archiveListLabel: document.getElementById("archiveListLabel"),
    archiveStats: document.getElementById("archiveStats"),
    caseFilterHost: document.getElementById("caseFilterHost"),
    archiveList: document.getElementById("archiveList"),
    reviewDetail: document.getElementById("reviewDetail")
  };

  const PAGE_VARIANT = document.body.dataset.pageVariant === "warcases" ? "warcases" : "review";

  function ctxHref(path) {
    if (typeof window !== "undefined" && window.__LEGACY_EMBED) {
      if (path.startsWith("/courtroom")) return "/legacy" + path;
      if (path.startsWith("/review")) return "/legacy" + path;
      if (path.startsWith("/warcases")) return "/legacy/warcases";
    }
    return path;
  }

  const SHELL_REVIEW = {
    zh: {
      htmlLang: "zh-CN",
      docTitle: "庭审归档",
      eyebrow: "民事诉讼 AI 庭审归档",
      title: "庭审归档",
      headerConfigLabel: "归档核心配置",
      workspace: "庭审工作台",
      review: "庭审归档",
      archiveCount: (count) => `${count} 条庭审归档`,
      storageMode: "服务端 JSON（data/review-archive.json），无服务时回退本地",
      railEyebrow: "案件级归档入口",
      railTitle: "庭审归档",
      railHint: "每次完整庭审结束后，系统会把本场可用的复盘摘要写入这里，供回看与比较；与战例库共用数据。",
      archiveListLabel: "归档列表",
      noArchiveTitle: "尚无庭审归档",
      noArchiveBody: "请先回到庭审工作台完成一场完整庭审，系统才会生成可浏览的庭审归档。",
      openWorkspace: "回到庭审工作台",
      statTotal: "累计归档",
      statPlaintiff: "原告占优",
      statDefendant: "被告占优",
      statUnclear: "裁判未明",
      latest: "最近归档",
      archivedAt: "归档时间",
      caseSummary: "案件摘要",
      rawExcerpt: "案件原文摘录",
      judgeReason: "法官理由摘录",
      issueDigest: "关键争点摘要",
      evidenceDigest: "关键证据摘要",
      plaintiffAssessment: "原告侧评估",
      defendantAssessment: "被告侧评估",
      plaintiffLabel: "原告",
      defendantLabel: "被告",
      advantage: "优势归纳",
      weakness: "薄弱环节",
      tactics: "最近策略记录",
      metaModel: "使用模型",
      metaRounds: "庭审轮次",
      metaType: "案件标签",
      metaCaseId: "关联案件",
      metaRunId: "本场场次",
      openSameCase: "打开同案工作台",
      plaintiffFavored: "原告占优",
      defendantFavored: "被告占优",
      unclear: "裁判未明",
      underPressure: "承压",
      issueFallback: "当前归档还不足以生成更细的争点摘要。",
      evidenceFallback: "当前归档还不足以生成明确证据摘要。",
      reviewSourceStructured: "结构化复盘",
      reviewSourceHeuristic: "启发式归纳",
      filterByCase: "按关联案件筛选",
      allCases: "全部案件",
      noRunsForCase: "该案件下暂无归档或战例：",
      clearCaseFilter: "查看全部"
    },
    en: {
      htmlLang: "en",
      docTitle: "Hearing Archive",
      eyebrow: "Civil Litigation AI — Hearing Archive",
      title: "Hearing Archive",
      headerConfigLabel: "Archive Setup",
      workspace: "Workspace",
      review: "Hearing Archive",
      archiveCount: (count) => `${count} archived hearings`,
      storageMode: "Server JSON (data/review-archive.json); falls back to local if offline",
      railEyebrow: "Case-Level Archive",
      railTitle: "Hearing Archive",
      railHint: "Each completed hearing is stored here for browsing and comparison; same data as War Cases.",
      archiveListLabel: "Archive List",
      noArchiveTitle: "No archive yet",
      noArchiveBody: "Complete one full hearing in the workspace first, then records will appear here.",
      openWorkspace: "Back to Workspace",
      statTotal: "Total",
      statPlaintiff: "Plaintiff Favored",
      statDefendant: "Defendant Favored",
      statUnclear: "Unclear",
      latest: "Latest",
      archivedAt: "Archived At",
      caseSummary: "Case Summary",
      rawExcerpt: "Case Excerpt",
      judgeReason: "Judge Reason Excerpt",
      issueDigest: "Key Issue Digest",
      evidenceDigest: "Key Evidence Digest",
      plaintiffAssessment: "Plaintiff Assessment",
      defendantAssessment: "Defendant Assessment",
      plaintiffLabel: "Plaintiff",
      defendantLabel: "Defendant",
      advantage: "Advantage",
      weakness: "Weakness",
      tactics: "Latest Tactic Record",
      metaModel: "Model",
      metaRounds: "Rounds",
      metaType: "Case Label",
      metaCaseId: "Linked case",
      metaRunId: "This run",
      openSameCase: "Open workspace for this case",
      plaintiffFavored: "Plaintiff Favored",
      defendantFavored: "Defendant Favored",
      unclear: "Outcome Unclear",
      underPressure: "Under Pressure",
      issueFallback: "This archive record is still too thin to derive a sharper issue digest.",
      evidenceFallback: "This archive record does not yet contain a clear evidence digest.",
      reviewSourceStructured: "Structured review",
      reviewSourceHeuristic: "Heuristic digest",
      filterByCase: "Filter by linked case",
      allCases: "All cases",
      noRunsForCase: "No archived runs for case:",
      clearCaseFilter: "Show all"
    }
  };

  const SHELL_WARCASES = {
    zh: {
      ...SHELL_REVIEW.zh,
      docTitle: "战例库",
      eyebrow: "民事诉讼 AI 战例索引",
      title: "战例库",
      headerConfigLabel: "战例索引说明",
      review: "庭审归档",
      archiveCount: (count) => `${count} 条庭审战例`,
      railEyebrow: "按场次浏览",
      railTitle: "历史庭审",
      railHint: "与「庭审归档」共用数据源；每条对应一次完整庭审（含 caseId / runId），便于按案比较多把。",
      noArchiveTitle: "尚无战例",
      noArchiveBody: "请先在庭审大厅完成至少一场完整庭审。记录会同步出现在「庭审归档」与本页。",
      archiveListLabel: "战例列表",
      latest: "最近一场"
    },
    en: {
      ...SHELL_REVIEW.en,
      docTitle: "War Cases",
      eyebrow: "Civil Litigation AI — War Case Index",
      title: "War Cases",
      headerConfigLabel: "Index",
      review: "Hearing Archive",
      archiveCount: (count) => `${count} hearing runs`,
      railEyebrow: "Browse by run",
      railTitle: "Hearing history",
      railHint: "Same data as the Hearing Archive. Each row is one completed run (caseId / runId).",
      noArchiveTitle: "No war cases yet",
      noArchiveBody: "Complete a full hearing first. Records appear in Hearing Archive and here.",
      archiveListLabel: "Runs",
      latest: "Latest run"
    }
  };

  function locale() {
    return localStorage.getItem(STORAGE.locale) === "en" ? "en" : "zh";
  }

  function shell() {
    const pack = PAGE_VARIANT === "warcases" ? SHELL_WARCASES : SHELL_REVIEW;
    return pack[locale()];
  }

  function escapeHtml(value) {
    return String(value || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function normalizeRecord(record, index) {
    if (!record) return null;

    return {
      id: record.id || `archive_${index}`,
      caseId: record.caseId || null,
      runId: record.runId || null,
      title: record.title || (locale() === "zh" ? "未命名案件" : "Untitled Hearing"),
      caseType: record.caseType || (locale() === "zh" ? "民事争议归档" : "Civil Dispute Archive"),
      model: record.model || "doubao-seed-2-0-pro-260215",
      transcriptCount: Number(record.transcriptCount || 0),
      createdAt: record.createdAt || new Date(0).toISOString(),
      winner: record.winner || "unclear",
      caseSummary: Array.isArray(record.caseSummary) ? record.caseSummary : [],
      excerpt: record.excerpt || String(record.caseText || "").slice(0, 240),
      judgeReason: record.judgeReason || "",
      issueDigest: Array.isArray(record.issueDigest) ? record.issueDigest : [],
      evidenceDigest: Array.isArray(record.evidenceDigest) ? record.evidenceDigest : [],
      plaintiffAdvantage: record.plaintiffAdvantage || "",
      plaintiffWeakness: record.plaintiffWeakness || "",
      defendantAdvantage: record.defendantAdvantage || "",
      defendantWeakness: record.defendantWeakness || "",
      plaintiffTactics: Array.isArray(record.plaintiffTactics) ? record.plaintiffTactics : [],
      defendantTactics: Array.isArray(record.defendantTactics) ? record.defendantTactics : [],
      reviewSource: record.reviewSource === "structured" ? "structured" : "heuristic"
    };
  }

  function loadArchiveRecordsFromLocal() {
    const latest = readJson(STORAGE.latestReview, null);
    const archive = readJson(STORAGE.archive, []);
    const combined = Array.isArray(archive) ? [...archive] : [];

    if (latest && !combined.some((item) => item?.id && latest.id && item.id === latest.id)) {
      combined.unshift(latest);
    }

    return combined
      .map(normalizeRecord)
      .filter(Boolean)
      .sort((left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0));
  }

  async function loadArchiveRecords() {
    try {
      const res = await fetch("/api/reviews");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items) && data.items.length > 0) {
          return data.items
            .map(normalizeRecord)
            .filter(Boolean)
            .sort((left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0));
        }
      }
    } catch (e) {
      /* file:// or server down */
    }
    return loadArchiveRecordsFromLocal();
  }

  function winnerLabel(winner) {
    if (winner === "plaintiff") return shell().plaintiffFavored;
    if (winner === "defendant") return shell().defendantFavored;
    return shell().unclear;
  }

  function pressureLabel(winner, side) {
    if (winner === side) return winnerLabel(winner);
    if (winner === "unclear") return shell().unclear;
    return shell().underPressure;
  }

  function badgeTone(winner) {
    if (winner === "plaintiff") return "border-[#8f2323]/18 bg-[#8f2323]/8 text-[#8f2323]";
    if (winner === "defendant") return "border-[#285943]/18 bg-[#285943]/8 text-[#285943]";
    return "border-[#a78342]/18 bg-[#a78342]/8 text-[#a78342]";
  }

  function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? String(value || "")
      : date.toLocaleString(locale() === "zh" ? "zh-CN" : "en-US");
  }

  function caseRunArchiveLine(item) {
    if (!item.caseId && !item.runId) return "";
    const s = shell();
    const parts = [];
    if (item.caseId) parts.push(`${s.metaCaseId} ${item.caseId}`);
    if (item.runId) parts.push(`${s.metaRunId} ${item.runId}`);
    return `<div class="text-[11px] font-mono leading-5 text-[#6c5446]/85 mb-3">${escapeHtml(parts.join(" · "))}</div>`;
  }

  function caseRunDetailBlock(record) {
    if (!record.caseId && !record.runId) return "";
    const s = shell();
    const caseCell = record.caseId
      ? `<div class="min-w-0">
          <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/62 mb-2">${escapeHtml(s.metaCaseId)}</div>
          <div class="text-[14px] leading-6 font-mono text-[#26170f] break-all">${escapeHtml(record.caseId)}</div>
        </div>`
      : "";
    const runCell = record.runId
      ? `<div class="min-w-0">
          <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/62 mb-2">${escapeHtml(s.metaRunId)}</div>
          <div class="text-[14px] leading-6 font-mono text-[#26170f] break-all">${escapeHtml(record.runId)}</div>
        </div>`
      : "";
    const link = record.caseId
      ? `<a href="/courtroom?caseId=${encodeURIComponent(record.caseId)}" class="shrink-0 inline-flex items-center justify-center px-5 py-2.5 rounded-full border border-[rgba(56,31,16,0.12)] bg-white/60 text-[11px] font-bold tracking-[0.12em] uppercase text-[#26170f] hover:bg-white/90 transition">${escapeHtml(s.openSameCase)}</a>`
      : "";
    return `
            <article class="md:col-span-3 rounded-[24px] border border-[rgba(56,31,16,0.06)] bg-white/45 p-5">
              <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div class="grid sm:grid-cols-2 gap-5 flex-1 min-w-0">
                  ${caseCell}
                  ${runCell}
                </div>
                ${link}
              </div>
            </article>`;
  }

  function renderShell(archive) {
    document.documentElement.lang = shell().htmlLang;
    document.title = shell().docTitle;

    const eyebrowIcon = PAGE_VARIANT === "warcases" ? "lucide:library" : "lucide:history";
    refs.reviewEyebrow.innerHTML = `<iconify-icon icon="${eyebrowIcon}" class="text-accent"></iconify-icon> ${escapeHtml(shell().eyebrow)}`;
    refs.reviewPageTitle.textContent = shell().title;
    refs.headerConfigLabel.textContent = shell().headerConfigLabel;
    if (refs.workspaceNavLink) refs.workspaceNavLink.textContent = shell().workspace;
    if (refs.reviewNavLabel) refs.reviewNavLabel.textContent = shell().review;
    refs.archiveCountMeta.textContent = shell().archiveCount(archive.length);
    refs.archiveModeMeta.textContent = shell().storageMode;
    refs.archiveRailEyebrow.textContent = shell().railEyebrow;
    refs.archiveRailTitle.textContent = shell().railTitle;
    refs.archiveRailHint.textContent = shell().railHint;
    refs.archiveListLabel.textContent = shell().archiveListLabel;
  }

  function renderHeaderMeta(current) {
    refs.headerConfigMeta.innerHTML = `
      <span class="px-3 py-1 rounded-full border border-[#6c5446]/15 bg-white/40 text-[#26170f] text-[11px] font-medium">${escapeHtml(current.model)}</span>
      <span class="px-3 py-1 rounded-full border border-[#a78342]/16 bg-[#a78342]/6 text-[#a78342] text-[11px] font-medium">${escapeHtml(current.caseType)}</span>
    `;
  }

  function renderStats(archive) {
    const plaintiffCount = archive.filter((item) => item.winner === "plaintiff").length;
    const defendantCount = archive.filter((item) => item.winner === "defendant").length;
    const unclearCount = archive.filter((item) => item.winner === "unclear").length;

    refs.archiveStats.innerHTML = `
      <article class="rounded-[22px] border border-[rgba(56,31,16,0.06)] bg-white/40 p-4">
        <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/62 mb-2">${escapeHtml(shell().statTotal)}</div>
        <div class="font-['Cormorant_Garamond'] text-3xl font-bold text-[#26170f]">${archive.length}</div>
      </article>
      <article class="rounded-[22px] border border-[rgba(56,31,16,0.06)] bg-white/40 p-4">
        <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/62 mb-2">${escapeHtml(shell().statPlaintiff)}</div>
        <div class="font-['Cormorant_Garamond'] text-3xl font-bold text-[#8f2323]">${plaintiffCount}</div>
      </article>
      <article class="rounded-[22px] border border-[rgba(56,31,16,0.06)] bg-white/40 p-4">
        <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/62 mb-2">${escapeHtml(shell().statDefendant)}</div>
        <div class="font-['Cormorant_Garamond'] text-3xl font-bold text-[#285943]">${defendantCount}</div>
      </article>
      <article class="rounded-[22px] border border-[rgba(56,31,16,0.06)] bg-white/40 p-4">
        <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/62 mb-2">${escapeHtml(shell().statUnclear)}</div>
        <div class="font-['Cormorant_Garamond'] text-3xl font-bold text-[#a78342]">${unclearCount}</div>
      </article>
    `;
  }

  function renderCaseFilter(fullArchive, selectedCaseId) {
    if (!refs.caseFilterHost) return;
    const ids = [...new Set(fullArchive.map((i) => i.caseId).filter(Boolean))];
    if (!ids.length) {
      refs.caseFilterHost.innerHTML = "";
      refs.caseFilterHost.classList.add("hidden");
      return;
    }
    const s = shell();
    const opts = [
      `<option value="">${escapeHtml(s.allCases)}</option>`,
      ...ids.map(
        (id) =>
          `<option value="${escapeHtml(id)}"${id === selectedCaseId ? " selected" : ""}>${escapeHtml(id)}</option>`
      )
    ].join("");
    refs.caseFilterHost.innerHTML = `
      <label class="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/62 mb-2">${escapeHtml(s.filterByCase)}</label>
      <select id="caseIdFilterSelect" class="w-full rounded-2xl border border-[rgba(56,31,16,0.12)] bg-white/60 px-3 py-2 text-[12px] text-[#26170f] font-mono">${opts}</select>
    `;
    refs.caseFilterHost.classList.remove("hidden");
    const sel = document.getElementById("caseIdFilterSelect");
    if (sel) {
      sel.addEventListener("change", () => {
        const v = sel.value;
        const url = new URL(window.location.href);
        if (v) url.searchParams.set("caseId", v);
        else url.searchParams.delete("caseId");
        url.searchParams.delete("id");
        window.location.href = `${url.pathname}${url.search}`;
      });
    }
  }

  function renderNoRunsForCase(caseId) {
    const s = shell();
    const base = PAGE_VARIANT === "warcases" ? "/warcases" : "/review";
    refs.archiveList.innerHTML = "";
    refs.headerConfigMeta.innerHTML = "";
    refs.reviewDetail.innerHTML = `
      <section class="parchment-card rounded-[34px] p-10 max-w-[720px] mx-auto text-center">
        <p class="text-[15px] leading-8 text-[#6c5446] mb-6">${escapeHtml(s.noRunsForCase)} <span class="font-mono text-[#26170f]">${escapeHtml(caseId)}</span></p>
        <a href="${ctxHref(base)}" class="inline-flex items-center justify-center px-6 py-3 rounded-full bg-[#8f2323] text-white text-[11px] font-bold tracking-[0.16em] uppercase hover:bg-[#7b1717] transition">${escapeHtml(s.clearCaseFilter)}</a>
      </section>
    `;
  }

  function renderEmpty() {
    refs.archiveList.innerHTML = "";
    if (refs.caseFilterHost) {
      refs.caseFilterHost.innerHTML = "";
      refs.caseFilterHost.classList.add("hidden");
    }
    refs.headerConfigMeta.innerHTML = "";
    refs.reviewDetail.innerHTML = `
      <section class="parchment-card rounded-[34px] p-10 max-w-[720px] mx-auto text-center">
        <div class="w-16 h-16 mx-auto rounded-full bg-[#a78342]/10 text-[#a78342] inline-flex items-center justify-center mb-5">
          <iconify-icon icon="lucide:folders" class="text-3xl"></iconify-icon>
        </div>
        <h2 class="font-['Cormorant_Garamond'] text-[40px] leading-none font-bold text-[#26170f] mb-4">${escapeHtml(shell().noArchiveTitle)}</h2>
        <p class="text-[15px] leading-8 text-[#6c5446] mb-7">${escapeHtml(shell().noArchiveBody)}</p>
        <a href="/courtroom" class="inline-flex items-center justify-center px-6 py-3 rounded-full bg-[#8f2323] text-white text-[11px] font-bold tracking-[0.16em] uppercase hover:bg-[#7b1717] transition">${escapeHtml(shell().openWorkspace)}</a>
      </section>
    `;
  }

  function renderArchiveList(archive, selectedId) {
    refs.archiveList.innerHTML = archive.map((item, index) => `
      <button
        type="button"
        data-review-id="${escapeHtml(item.id)}"
        class="archive-item w-full text-left rounded-[24px] border border-[rgba(56,31,16,0.06)] bg-white/38 p-5 transition hover:bg-white/56 ${item.id === selectedId ? "active" : ""}"
      >
        <div class="flex items-center justify-between gap-3 mb-3">
          <span class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#a78342]">${index === 0 ? escapeHtml(shell().latest) : escapeHtml(item.caseType)}</span>
          <span class="px-2.5 py-1 rounded-full border ${badgeTone(item.winner)} text-[10px] font-bold tracking-[0.12em] uppercase">${escapeHtml(winnerLabel(item.winner))}</span>
        </div>
        <div class="font-['Cormorant_Garamond'] text-[28px] leading-none font-bold text-[#26170f] mb-3">${escapeHtml(item.title)}</div>
        <div class="text-[12px] leading-6 text-[#6c5446] mb-3">${escapeHtml(item.excerpt || item.caseSummary[0] || "")}</div>
        ${caseRunArchiveLine(item)}
        <div class="flex items-center justify-between gap-4 text-[10px] uppercase tracking-[0.14em] text-[#6c5446]/62">
          <span>${escapeHtml(shell().archivedAt)}</span>
          <span>${escapeHtml(formatDate(item.createdAt))}</span>
        </div>
      </button>
    `).join("");
  }

  function renderDetail(record) {
    refs.reviewDetail.innerHTML = `
      <div class="space-y-6">
        <section class="parchment-card rounded-[34px] p-8 md:p-10">
          <div class="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-6">
            <div class="max-w-[860px]">
              <div class="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a78342] mb-3">${escapeHtml(record.caseType)}</div>
              <h2 class="font-['Cormorant_Garamond'] text-[46px] leading-none font-bold tracking-tight text-[#26170f]">${escapeHtml(record.title)}</h2>
              <p class="mt-4 text-[15px] leading-8 text-[#6c5446]">${escapeHtml(record.excerpt || record.caseSummary[0] || "")}</p>
            </div>
            <div class="flex flex-col items-start xl:items-end gap-3">
              <span class="px-4 py-2 rounded-full border ${badgeTone(record.winner)} text-[11px] font-bold tracking-[0.16em] uppercase">${escapeHtml(winnerLabel(record.winner))}</span>
              <div class="text-[10px] font-bold uppercase tracking-[0.16em] text-[#6c5446]/58">${escapeHtml(shell().archivedAt)}</div>
              <div class="text-[13px] leading-6 text-[#6c5446]">${escapeHtml(formatDate(record.createdAt))}</div>
            </div>
          </div>
            <div class="grid md:grid-cols-3 gap-4 mt-8">
            <article class="rounded-[24px] border border-[rgba(56,31,16,0.06)] bg-white/45 p-5">
              <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/62 mb-2">${escapeHtml(shell().metaType)}</div>
              <div class="text-[15px] leading-7 text-[#26170f] mb-2">${escapeHtml(record.caseType)}</div>
              <span class="inline-block px-2.5 py-1 rounded-full border border-[rgba(56,31,16,0.1)] bg-white/50 text-[10px] font-bold tracking-[0.1em] text-[#6c5446]/85">${escapeHtml(record.reviewSource === "structured" ? shell().reviewSourceStructured : shell().reviewSourceHeuristic)}</span>
            </article>
            <article class="rounded-[24px] border border-[rgba(56,31,16,0.06)] bg-white/45 p-5">
              <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/62 mb-2">${escapeHtml(shell().metaModel)}</div>
              <div class="text-[15px] leading-7 text-[#26170f]">${escapeHtml(record.model)}</div>
            </article>
            <article class="rounded-[24px] border border-[rgba(56,31,16,0.06)] bg-white/45 p-5">
              <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/62 mb-2">${escapeHtml(shell().metaRounds)}</div>
              <div class="text-[15px] leading-7 text-[#26170f]">${escapeHtml(String(record.transcriptCount || 0))}</div>
            </article>
            ${caseRunDetailBlock(record)}
          </div>
        </section>

        <section class="grid xl:grid-cols-[1.08fr_0.92fr] gap-6">
          <article class="parchment-card rounded-[30px] p-7">
            <div class="text-[10px] font-bold uppercase tracking-[0.18em] text-[#a78342] mb-3">${escapeHtml(shell().caseSummary)}</div>
            <div class="space-y-3 text-[15px] leading-8 text-[#26170f]">
              ${(record.caseSummary.length ? record.caseSummary : [record.excerpt]).map((item) => `<p>${escapeHtml(item)}</p>`).join("")}
            </div>
          </article>
          <article class="parchment-card rounded-[30px] p-7">
            <div class="text-[10px] font-bold uppercase tracking-[0.18em] text-[#a78342] mb-3">${escapeHtml(shell().judgeReason)}</div>
            <p class="text-[16px] leading-8 text-[#26170f]">${escapeHtml(record.judgeReason || "")}</p>
          </article>
        </section>

        <section class="grid xl:grid-cols-[1.05fr_0.95fr] gap-6">
          <article class="parchment-card rounded-[30px] p-7">
            <div class="text-[10px] font-bold uppercase tracking-[0.18em] text-[#a78342] mb-4">${escapeHtml(shell().rawExcerpt)}</div>
            <p class="text-[14px] leading-8 text-[#6c5446]">${escapeHtml(record.excerpt || "")}</p>
          </article>
          <article class="parchment-card rounded-[30px] p-7">
            <div class="grid md:grid-cols-2 gap-5">
              <div>
                <div class="text-[10px] font-bold uppercase tracking-[0.18em] text-[#a78342] mb-3">${escapeHtml(shell().issueDigest)}</div>
                <ul class="space-y-3 text-[14px] leading-7 text-[#26170f]">
                  ${(record.issueDigest.length ? record.issueDigest : [shell().issueFallback]).map((item) => `<li>• ${escapeHtml(item)}</li>`).join("")}
                </ul>
              </div>
              <div>
                <div class="text-[10px] font-bold uppercase tracking-[0.18em] text-[#a78342] mb-3">${escapeHtml(shell().evidenceDigest)}</div>
                <ul class="space-y-3 text-[14px] leading-7 text-[#26170f]">
                  ${(record.evidenceDigest.length ? record.evidenceDigest : [shell().evidenceFallback]).map((item) => `<li>• ${escapeHtml(item)}</li>`).join("")}
                </ul>
              </div>
            </div>
          </article>
        </section>

        <section class="grid xl:grid-cols-2 gap-6">
          <article class="parchment-card rounded-[30px] p-7">
            <div class="flex items-center justify-between gap-4 mb-6">
              <div>
                <div class="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8f2323] mb-2">${escapeHtml(shell().plaintiffAssessment)}</div>
                <div class="font-['Cormorant_Garamond'] text-[34px] leading-none font-bold text-[#26170f]">${escapeHtml(shell().plaintiffLabel)}</div>
              </div>
              <span class="px-3 py-1.5 rounded-full border border-[#8f2323]/16 bg-[#8f2323]/6 text-[#8f2323] text-[10px] font-bold tracking-[0.14em] uppercase">${escapeHtml(pressureLabel(record.winner, "plaintiff"))}</span>
            </div>
            <div class="grid md:grid-cols-2 gap-4 mb-5">
              <div class="rounded-[22px] bg-white/42 border border-[rgba(56,31,16,0.06)] p-5">
                <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/68 mb-2">${escapeHtml(shell().advantage)}</div>
                <p class="text-[14px] leading-7 text-[#26170f]">${escapeHtml(record.plaintiffAdvantage || record.judgeReason)}</p>
              </div>
              <div class="rounded-[22px] bg-white/42 border border-[rgba(56,31,16,0.06)] p-5">
                <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/68 mb-2">${escapeHtml(shell().weakness)}</div>
                <p class="text-[14px] leading-7 text-[#26170f]">${escapeHtml(record.plaintiffWeakness || record.judgeReason)}</p>
              </div>
            </div>
            <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/68 mb-3">${escapeHtml(shell().tactics)}</div>
            <div class="flex flex-wrap gap-2">
              ${record.plaintiffTactics.map((item) => `<span class="px-3 py-1.5 rounded-full bg-[#8f2323]/8 text-[#8f2323] text-[10px] font-bold tracking-[0.14em] border border-[#8f2323]/16">${escapeHtml(item)}</span>`).join("")}
            </div>
          </article>

          <article class="parchment-card rounded-[30px] p-7">
            <div class="flex items-center justify-between gap-4 mb-6">
              <div>
                <div class="text-[10px] font-bold uppercase tracking-[0.18em] text-[#285943] mb-2">${escapeHtml(shell().defendantAssessment)}</div>
                <div class="font-['Cormorant_Garamond'] text-[34px] leading-none font-bold text-[#26170f]">${escapeHtml(shell().defendantLabel)}</div>
              </div>
              <span class="px-3 py-1.5 rounded-full border border-[#285943]/16 bg-[#285943]/6 text-[#285943] text-[10px] font-bold tracking-[0.14em] uppercase">${escapeHtml(pressureLabel(record.winner, "defendant"))}</span>
            </div>
            <div class="grid md:grid-cols-2 gap-4 mb-5">
              <div class="rounded-[22px] bg-white/42 border border-[rgba(56,31,16,0.06)] p-5">
                <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/68 mb-2">${escapeHtml(shell().advantage)}</div>
                <p class="text-[14px] leading-7 text-[#26170f]">${escapeHtml(record.defendantAdvantage || record.judgeReason)}</p>
              </div>
              <div class="rounded-[22px] bg-white/42 border border-[rgba(56,31,16,0.06)] p-5">
                <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/68 mb-2">${escapeHtml(shell().weakness)}</div>
                <p class="text-[14px] leading-7 text-[#26170f]">${escapeHtml(record.defendantWeakness || record.judgeReason)}</p>
              </div>
            </div>
            <div class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c5446]/68 mb-3">${escapeHtml(shell().tactics)}</div>
            <div class="flex flex-wrap gap-2">
              ${record.defendantTactics.map((item) => `<span class="px-3 py-1.5 rounded-full bg-[#285943]/8 text-[#285943] text-[10px] font-bold tracking-[0.14em] border border-[#285943]/16">${escapeHtml(item)}</span>`).join("")}
            </div>
          </article>
        </section>
      </div>
    `;
  }

  async function init() {
    const fullArchive = await loadArchiveRecords();
    const params = new URLSearchParams(window.location.search);
    const caseIdFilter = params.get("caseId") || "";
    const archive = caseIdFilter
      ? fullArchive.filter((item) => item.caseId === caseIdFilter)
      : fullArchive;

    renderShell(archive);
    renderStats(archive);
    renderCaseFilter(fullArchive, caseIdFilter);

    if (!fullArchive.length) {
      renderEmpty();
      return;
    }

    if (!archive.length) {
      renderNoRunsForCase(caseIdFilter);
      return;
    }

    let selectedId = params.get("id") || archive[0].id;
    if (!archive.some((item) => item.id === selectedId)) {
      selectedId = archive[0].id;
    }

    function commit(nextId) {
      selectedId = nextId;
      renderArchiveList(archive, selectedId);
      const selected = archive.find((item) => item.id === selectedId) || archive[0];
      renderHeaderMeta(selected);
      renderDetail(selected);

      refs.archiveList.querySelectorAll("[data-review-id]").forEach((button) => {
        button.addEventListener("click", () => {
          const next = button.getAttribute("data-review-id");
          if (!next || next === selectedId) return;
          commit(next);
          const nextUrl = new URL(window.location.href);
          nextUrl.searchParams.set("id", next);
          history.replaceState({}, "", nextUrl);
        });
      });
    }

    commit(selectedId);
  }

  init();
})();
