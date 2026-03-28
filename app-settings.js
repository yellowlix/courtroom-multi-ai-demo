(() => {
  const STORAGE = {
    locale: "court_ui_locale_v1",
    model: "court_model_pref_v1"
  };

  const refs = {
    overlay: document.getElementById("settingsOverlay"),
    panel: document.getElementById("settingsPanel"),
    settingsBtn: document.getElementById("settingsBtn"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    langZhBtn: document.getElementById("langZhBtn"),
    langEnBtn: document.getElementById("langEnBtn"),
    modelInput: document.getElementById("settingsModelInput"),
    statusMessage: document.getElementById("statusMessage"),
    headerMeta: document.getElementById("headerConfigMeta"),
    workspaceEyebrow: document.getElementById("workspaceEyebrow"),
    pageTitle: document.getElementById("pageTitle"),
    workspaceViewBtnText: document.getElementById("workspaceViewBtnText"),
    reviewViewBtnText: document.getElementById("reviewViewBtnText"),
    headerConfigLabel: document.getElementById("headerConfigLabel"),
    sampleBtnText: document.getElementById("sampleBtnText"),
    railSettingsLabel: document.getElementById("railSettingsLabel"),
    runBtnText: document.getElementById("runBtnText"),
    caseCenterHeading: document.getElementById("caseCenterHeading"),
    caseCenterTag: document.getElementById("caseCenterTag"),
    caseCenterSummary: document.getElementById("caseCenterSummary"),
    claimSizeLabel: document.getElementById("claimSizeLabel"),
    claimSizeValue: document.getElementById("claimSizeValue"),
    evidencePackLabel: document.getElementById("evidencePackLabel"),
    evidencePackValue: document.getElementById("evidencePackValue"),
    statusHeading: document.getElementById("statusHeading"),
    evolutionHeading: document.getElementById("evolutionHeading"),
    evolutionTag: document.getElementById("evolutionTag"),
    focusHeading: document.getElementById("focusHeading"),
    focusList: document.getElementById("focusList"),
    phaseProgressLabel: document.getElementById("phaseProgressLabel"),
    phaseProgressCurrent: document.getElementById("phaseProgressCurrent"),
    phaseProgressHint: document.getElementById("phaseProgressHint"),
    plaintiffDeskHeading: document.getElementById("plaintiffDeskHeading"),
    plaintiffDeskSubtitle: document.getElementById("plaintiffDeskSubtitle"),
    plaintiffDeskTag: document.getElementById("plaintiffDeskTag"),
    benchHeading: document.getElementById("benchHeading"),
    benchSubtitle: document.getElementById("benchSubtitle"),
    benchTag: document.getElementById("benchTag"),
    defendantDeskHeading: document.getElementById("defendantDeskHeading"),
    defendantDeskSubtitle: document.getElementById("defendantDeskSubtitle"),
    defendantDeskTag: document.getElementById("defendantDeskTag"),
    inspectorTitle: document.getElementById("inspectorTitle"),
    settingsTitle: document.getElementById("settingsTitle"),
    settingsDescription: document.getElementById("settingsDescription"),
    languageLabel: document.getElementById("languageLabel"),
    settingsModelLabel: document.getElementById("settingsModelLabel"),
    settingsModelHint: document.getElementById("settingsModelHint"),
    settingsSampleLabel: document.getElementById("settingsSampleLabel"),
    settingsSampleHint: document.getElementById("settingsSampleHint"),
    settingsNoteTitle: document.getElementById("settingsNoteTitle"),
    settingsNoteText: document.getElementById("settingsNoteText"),
    langZhHint: document.getElementById("langZhHint"),
    langEnHint: document.getElementById("langEnHint")
  };

  if (!refs.overlay || !refs.panel) return;

  const SHELL = {
    zh: {
      htmlLang: "zh-CN",
      docTitle: "原被告 AI 法庭",
      eyebrow: "原被告对抗式民事庭审工作台",
      title: "原被告 AI 法庭",
      workspaceView: "庭审大厅",
      reviewView: "庭审归档",
      headerConfigLabel: "当前配置",
      sampleBtn: "更换卷宗",
      railGovernanceLabel: "治理与设置",
      runBtn: "开始庭审",
      caseCenterHeading: "案件中心",
      caseCenterTag: "MVP 版本",
      caseCenterSummary: "围绕违约、损失与证明力展开短回合攻防，让原告与被告围绕同一争点逐步推进庭审。",
      claimSizeLabel: "争议金额",
      claimSizeValue: "人民币 200 万",
      evidencePackLabel: "证据包",
      evidencePackValue: "5 份",
      statusHeading: "实时庭审脉搏",
      evolutionHeading: "律师进化快照",
      evolutionTag: "收集 + 进化",
      focusHeading: "当前版本重点",
      focusItems: [
        "顶部保留更换卷宗与开始庭审；语言与模型在左侧边栏「治理与设置」中调整。",
        "主舞台按原告、法官、被告三席位展示同一争点的攻防顺序。",
        "右侧卷宗拆为卷宗、成长与提示链三个页签，避免信息混杂。"
      ],
      phaseProgressLabel: "当前阶段",
      awaitingTitle: "等待开庭",
      awaitingHint: "主舞台会随着流式输出高亮当前对抗阶段，让原告、被告与法官的节奏更清楚。",
      completeTitle: "庭审完成",
      completeHint: "本场攻防、法官归纳和成长快照已经归档，可在右侧卷宗中回看。",
      plaintiffDeskHeading: "原告律师席",
      plaintiffDeskSubtitle: "起诉主张与举证补强",
      plaintiffDeskTag: "主张 + 补强",
      benchHeading: "法官中裁席",
      benchSubtitle: "争点整理与裁判归纳",
      benchTag: "归纳 + 倾向",
      defendantDeskHeading: "被告律师席",
      defendantDeskSubtitle: "答辩抗辩与交叉质证",
      defendantDeskTag: "答辩 + 质证",
      inspectorTitle: "律师卷宗",
      settingsTitle: "法庭设置",
      settingsDescription: "把界面语言和模型配置集中到一个入口里，卷宗切换保留在主界面。",
      languageLabel: "界面语言",
      settingsModelLabel: "推理模型",
      settingsModelHint: "修改后将用于下一次庭审请求。",
      settingsSampleLabel: "操作提示",
      settingsSampleHint: "卷宗切换在顶部「更换卷宗」与左侧案情区；界面语言与推理模型在左侧边栏「治理与设置」中调整。",
      settingsNoteTitle: "语言说明",
      settingsNoteText: "界面支持中英文切换；当前庭审代理仍以中文输出为主。",
      langZhHint: "默认法庭外壳与设置文案",
      langEnHint: "演示与分享用的英文外壳",
      sampleMetaSuffix: "个示例卷宗",
      localeMeta: "中文界面",
      tabDossier: "卷宗",
      tabGrowth: "成长",
      tabPrompt: "提示链",
      emptyCard: "请选择一张庭审卡片",
      emptyHint: "点击任意庭审卡片，查看完整输出、继承上下文和律师成长卷宗。",
      noContent: "尚无内容。",
      readyForCourt: "等待出庭",
      liveDebate: "实时辩论",
      inspect: "查看",
      statusAwaiting: "待出庭",
      statusStreaming: "生成中",
      statusFiled: "已归档",
      statusVerdict: "裁判归档",
      outcomeFavored: "占优",
      outcomePressure: "承压",
      outcomeUnclear: "待裁定",
      outcomeNone: "尚无庭审",
      totalHearings: "累计庭审",
      labels: {
        phase: "当前阶段",
        inheritance: "继承上下文",
        roleMission: "角色任务",
        liveOutput: "实时输出",
        growthDossier: "成长卷宗",
        latestResult: "最近结果",
        totalHearings: "累计庭审",
        specialty: "擅长方向",
        latestReason: "最近理由",
        absorbedTactics: "关键策略记录",
        collectedRecord: "收集记录",
        contextLineage: "上下文链路",
        lineageEmpty: "本轮直接从案件材料启动，尚未继承前置回合。",
        systemPrompt: "系统提示词",
        userPrompt: "用户提示词"
      }
    },
    en: {
      htmlLang: "en",
      docTitle: "Plaintiff vs Defendant AI Court",
      eyebrow: "Adversarial Civil Litigation Workspace",
      title: "Plaintiff vs Defendant AI Court",
      workspaceView: "Courtroom",
      reviewView: "Hearing Archive",
      headerConfigLabel: "Current Setup",
      sampleBtn: "Rotate Dossier",
      railGovernanceLabel: "Governance & Settings",
      runBtn: "Start Hearing",
      caseCenterHeading: "Case Center",
      caseCenterTag: "MVP Build",
      caseCenterSummary: "Run short adversarial rounds around breach, damages, and proof strength so both sides advance the same disputed issue.",
      claimSizeLabel: "Claim Size",
      claimSizeValue: "RMB 2M",
      evidencePackLabel: "Evidence Pack",
      evidencePackValue: "5 files",
      statusHeading: "Hearing Pulse",
      evolutionHeading: "Counsel Evolution Snapshot",
      evolutionTag: "Collect + Evolve",
      focusHeading: "Current Focus",
      focusItems: [
        "Keep rotate dossier and start hearing on top; language and model are under Settings in the right dossier rail.",
        "Show the same disputed issue through plaintiff, bench, and defendant lanes.",
        "Split the right dossier into dossier, growth, and prompt-chain tabs to reduce mixed context."
      ],
      phaseProgressLabel: "Current Phase",
      awaitingTitle: "Awaiting Hearing",
      awaitingHint: "The board highlights the active adversarial phase as the stream moves from plaintiff to defendant and judge.",
      completeTitle: "Hearing Complete",
      completeHint: "This hearing is archived. Review output, growth, and prompt lineage in the right dossier.",
      plaintiffDeskHeading: "Plaintiff Counsel Desk",
      plaintiffDeskSubtitle: "Opening claim and evidence reinforcement",
      plaintiffDeskTag: "Claim + Reinforce",
      benchHeading: "Judicial Bench",
      benchSubtitle: "Issue framing and ruling synthesis",
      benchTag: "Bench + Summary",
      defendantDeskHeading: "Defendant Counsel Desk",
      defendantDeskSubtitle: "Defense answer and cross challenge",
      defendantDeskTag: "Answer + Cross",
      inspectorTitle: "Counsel Dossier",
      settingsTitle: "Courtroom Settings",
      settingsDescription: "Keep shell language and model controls in one place. Dossier switching stays on the main workspace.",
      languageLabel: "Shell Language",
      settingsModelLabel: "Reasoning Model",
      settingsModelHint: "Changes apply to the next hearing request.",
      settingsSampleLabel: "Usage Note",
      settingsSampleHint: "Rotate dossier and case text stay on the main workspace; shell language and model live under Governance & Settings in the left rail.",
      settingsNoteTitle: "Language Note",
      settingsNoteText: "The shell can switch between Chinese and English; live courtroom output still favors Chinese.",
      langZhHint: "Default Chinese shell for labels and settings",
      langEnHint: "English shell for demos and sharing",
      sampleMetaSuffix: "sample dossiers",
      localeMeta: "English shell",
      tabDossier: "Dossier",
      tabGrowth: "Growth",
      tabPrompt: "Prompt Chain",
      emptyCard: "Select a hearing card",
      emptyHint: "Click any card to inspect its full prompts, inherited context, and counsel growth dossier.",
      noContent: "No content yet.",
      readyForCourt: "Ready for Court Call",
      liveDebate: "Live Debate",
      inspect: "Inspect",
      statusAwaiting: "Awaiting",
      statusStreaming: "Streaming",
      statusFiled: "Filed",
      statusVerdict: "Verdict",
      outcomeFavored: "Favorable",
      outcomePressure: "Under Pressure",
      outcomeUnclear: "Unclear",
      outcomeNone: "No Hearing",
      totalHearings: "Total Hearings",
      labels: {
        phase: "Current Phase",
        inheritance: "Inherited Context",
        roleMission: "Role Mission",
        liveOutput: "Live Output",
        growthDossier: "Growth Dossier",
        latestResult: "Latest Result",
        totalHearings: "Total Hearings",
        specialty: "Specialty",
        latestReason: "Latest Reason",
        absorbedTactics: "Key Strategy Record",
        collectedRecord: "Collected Record",
        contextLineage: "Context Lineage",
        lineageEmpty: "This round starts directly from the case materials.",
        systemPrompt: "System Prompt",
        userPrompt: "User Prompt"
      }
    }
  };

  const PHASES = [
    { en: "Opening Claim", zh: "起诉主张", hintEn: "The plaintiff frames requests, facts, and the liability path.", hintZh: "原告先明确诉请、事实基础与责任路径。" },
    { en: "Defense Answer", zh: "被告答辩", hintEn: "The defendant attacks proof, causation, and loss scope.", hintZh: "被告围绕证明力、因果关系与损失范围展开抗辩。" },
    { en: "Evidence Reinforcement", zh: "举证补强", hintEn: "The plaintiff reconnects contract performance, damage, and burden of proof.", hintZh: "原告补强履约事实、损失逻辑与举证完成度。" },
    { en: "Cross Challenge", zh: "交叉质证", hintEn: "The defendant stresses defects, uncertainty, and liability boundaries.", hintZh: "被告继续压缩证据价值，强调缺陷、不确定性与责任边界。" },
    { en: "Judicial Summary", zh: "法官归纳", hintEn: "The judge compares both sides and consolidates a ruling tendency.", hintZh: "法官对双方攻防进行比对归纳，形成裁判倾向。" }
  ];

  const AGENTS = {
    "Plaintiff Counsel AI": "原告律师 AI",
    "Defendant Counsel AI": "被告律师 AI",
    "Plaintiff Counsel AI (Reinforcement)": "原告律师 AI（举证补强）",
    "Defendant Counsel AI (Cross Challenge)": "被告律师 AI（交叉质证）",
    "Judge AI": "法官 AI"
  };

  // Keys must cover index.html plannedRounds and server.js agentDefinitions[].role (SSE / agent-start).
  const ROLES = {
    "Establishes the plaintiff's requests, factual basis, and strongest evidence route.": "代表原告建立诉请、事实基础与最强证据路径。",
    "Attacks the plaintiff's facts, causation path, and the weight of supporting proof.": "攻击原告的事实链、因果路径与证据权重。",
    "Reinforces performance, damage logic, and why the plaintiff meets the proof threshold.": "补强履约事实、损失逻辑以及原告已达到证明标准的理由。",
    "Compresses the proof value, highlights alternative explanations, and limits liability.": "压缩证明价值、强调替代解释，并尽量收缩责任边界。",
    "Compares both sides, weighs the evidence, and forms a likely ruling direction.": "对比双方观点、衡量证据权重，并形成可能的裁判方向。",
    "Represents the plaintiff and establishes the opening liability theory with facts and evidence.": "代表原告，基于事实与证据建立首轮责任主张。",
    "Represents the defendant and attacks the plaintiff's facts, causation, and proof strength.": "代表被告，攻击原告事实、因果链与证明强度。",
    "Strengthens the plaintiff's proof after the defense answer, focusing on performance, damages, and burden of proof.": "在被告答辩后补强原告证明，聚焦履约、损失与举证责任。",
    "Continues to reduce the plaintiff's proof value and emphasize defects, alternative explanations, and liability boundaries.": "继续压缩原告证明价值，强调缺陷、替代解释与责任边界。",
    "Synthesizes both sides' attacks and defenses and summarizes issues, evidentiary weight, and the likely ruling.": "归纳双方攻防、争点与证据权重，并给出可能的裁判倾向。"
  };

  const PROFILE_SEEDS = {
    zh: {
      plaintiff: {
        version: "基线档案",
        specialty: "设计费主张与交付证据链",
        fallbackReason: "尚无已归档庭审，真实胜负与理由将在首场完整庭审后写入。",
        baselineTactics: ["交付邮件链", "付款流程倒置", "结构化损失拆解"]
      },
      defendant: {
        version: "基线档案",
        specialty: "质量瑕疵与责任边界抗辩",
        fallbackReason: "尚无已归档庭审，真实抗辩表现将在首场完整庭审后写入。",
        baselineTactics: ["标准深度拆解", "证明价值压缩", "损失边界切割"]
      },
      judge: {
        version: "基线档案",
        specialty: "争点归纳与证据衡量",
        fallbackReason: "尚无已归档庭审，裁判归纳摘要将在首场完整庭审后写入。",
        baselineTactics: ["争点聚合", "举证顺序整理", "裁判理由压缩"]
      }
    },
    en: {
      plaintiff: {
        version: "BASELINE",
        specialty: "Contract fee claims and delivery-chain proof",
        fallbackReason: "No completed hearing has been archived yet.",
        baselineTactics: ["Delivery email ladder", "Payment process inversion", "Structured loss breakdown"]
      },
      defendant: {
        version: "BASELINE",
        specialty: "Quality defects and scope-limit defenses",
        fallbackReason: "No completed hearing has been archived yet.",
        baselineTactics: ["Depth standard dismantling", "Proof value compression", "Loss perimeter cutting"]
      },
      judge: {
        version: "BASELINE",
        specialty: "Issue framing and evidence weighting",
        fallbackReason: "No completed hearing has been archived yet.",
        baselineTactics: ["Issue consolidation", "Burden ordering", "Reasoning compression"]
      }
    }
  };

  let locale = localStorage.getItem(STORAGE.locale) === "en" ? "en" : "zh";
  let scheduleTranslateRaf = 0;

  const phaseByEn = new Map(PHASES.map((item) => [item.en, item]));
  const phaseByZh = new Map(PHASES.map((item) => [item.zh, item]));

  function shell() {
    return SHELL[locale];
  }

  function setText(node, value) {
    if (node) node.textContent = value;
  }

  function phaseName(value) {
    const phase = phaseByEn.get(value) || phaseByZh.get(value);
    if (!phase) return value;
    return locale === "zh" ? phase.zh : phase.en;
  }

  function phaseHint(value) {
    const phase = PHASES.find((item) => item.hintEn === value || item.hintZh === value || item.en === value || item.zh === value);
    if (!phase) return value;
    return locale === "zh" ? phase.hintZh : phase.hintEn;
  }

  function agentName(value) {
    if (locale === "zh") return AGENTS[value] || value;
    const reverse = Object.entries(AGENTS).find(([, zh]) => zh === value);
    return reverse ? reverse[0] : value;
  }

  function roleText(value) {
    if (locale === "zh") return ROLES[value] || value;
    const reverse = Object.entries(ROLES).find(([, zh]) => zh === value);
    return reverse ? reverse[0] : value;
  }

  function englishRole(value) {
    if (!value) return value;
    if (Object.prototype.hasOwnProperty.call(ROLES, value)) return value;
    const key = Object.keys(ROLES).find((k) => ROLES[k] === value);
    return key || value;
  }

  function outcomeText(value) {
    if (value === "favored") return shell().outcomeFavored;
    if (value === "unfavorable") return shell().outcomePressure;
    if (value === "unclear") return shell().outcomeUnclear;
    return shell().outcomeNone;
  }

  function numberValue(text) {
    const match = String(text || "").match(/\d+/);
    return match ? Number(match[0]) : 0;
  }

  function formatRounds(count) {
    return locale === "zh" ? `${count} 轮` : `${count} rounds`;
  }

  function formatHearings(count) {
    return locale === "zh" ? `${count} 次` : String(count);
  }

  function syncHeaderMeta() {
    if (!refs.headerMeta) return;
    const model = refs.modelInput?.value?.trim() || "doubao-seed-2-0-pro-260215";
    const sampleCount = typeof samples !== "undefined" ? samples.length : 0;
    refs.headerMeta.innerHTML = [
      `<span class="px-3 py-1 rounded-full border border-[#6c5446]/15 bg-white/40 text-[#26170f] text-[11px] font-medium">${model}</span>`,
      `<span class="px-3 py-1 rounded-full border border-[#a78342]/16 bg-[#a78342]/6 text-[#a78342] text-[11px] font-medium">${sampleCount} ${shell().sampleMetaSuffix}</span>`,
      `<span class="px-3 py-1 rounded-full border border-[#8f2323]/16 bg-[#8f2323]/6 text-[#8f2323] text-[11px] font-medium">${shell().localeMeta}</span>`
    ].join("");
  }

  function syncLanguageButtons() {
    [refs.langZhBtn, refs.langEnBtn].forEach((button) => {
      if (!button) return;
      const active = (button === refs.langZhBtn && locale === "zh") || (button === refs.langEnBtn && locale === "en");
      button.classList.toggle("bg-white/80", active);
      button.classList.toggle("border-[#8f2323]/25", active);
    });
  }

  function applyProfileSeeds() {
    const nextSeeds = PROFILE_SEEDS[locale];
    Object.keys(nextSeeds).forEach((key) => {
      counselProfileSeeds[key].version = nextSeeds[key].version;
      counselProfileSeeds[key].specialty = nextSeeds[key].specialty;
      counselProfileSeeds[key].fallbackReason = nextSeeds[key].fallbackReason;
      counselProfileSeeds[key].baselineTactics = [...nextSeeds[key].baselineTactics];
    });
  }

  function applyPhaseLocale() {
    phaseDefinitions.forEach((item, index) => {
      item.phase = locale === "zh" ? PHASES[index].zh : PHASES[index].en;
      item.hint = locale === "zh" ? PHASES[index].hintZh : PHASES[index].hintEn;
    });

    plannedRounds.forEach((item, index) => {
      item.phase = locale === "zh" ? PHASES[index].zh : PHASES[index].en;
      const en = englishRole(item.role);
      item.role = locale === "zh" ? roleText(en) : en;
    });
  }

  function applyShellText() {
    document.documentElement.lang = shell().htmlLang;
    document.title = shell().docTitle;
    setText(refs.workspaceEyebrow, shell().eyebrow);
    setText(refs.pageTitle, shell().title);
    setText(refs.workspaceViewBtnText, shell().workspaceView);
    setText(refs.reviewViewBtnText, shell().reviewView);
    setText(refs.headerConfigLabel, shell().headerConfigLabel);
    setText(refs.sampleBtnText, shell().sampleBtn);
    setText(refs.railSettingsLabel, shell().railGovernanceLabel);
    setText(refs.runBtnText, shell().runBtn);
    setText(refs.caseCenterHeading, shell().caseCenterHeading);
    setText(refs.caseCenterTag, shell().caseCenterTag);
    setText(refs.caseCenterSummary, shell().caseCenterSummary);
    setText(refs.claimSizeLabel, shell().claimSizeLabel);
    setText(refs.claimSizeValue, shell().claimSizeValue);
    setText(refs.evidencePackLabel, shell().evidencePackLabel);
    setText(refs.evidencePackValue, shell().evidencePackValue);
    setText(refs.statusHeading, shell().statusHeading);
    setText(refs.evolutionHeading, shell().evolutionHeading);
    setText(refs.evolutionTag, shell().evolutionTag);
    setText(refs.focusHeading, shell().focusHeading);
    refs.focusList.innerHTML = shell().focusItems.map((item) => `<li>${item}</li>`).join("");
    setText(refs.phaseProgressLabel, shell().phaseProgressLabel);
    setText(refs.plaintiffDeskHeading, shell().plaintiffDeskHeading);
    setText(refs.plaintiffDeskSubtitle, shell().plaintiffDeskSubtitle);
    setText(refs.plaintiffDeskTag, shell().plaintiffDeskTag);
    setText(refs.benchHeading, shell().benchHeading);
    setText(refs.benchSubtitle, shell().benchSubtitle);
    setText(refs.benchTag, shell().benchTag);
    setText(refs.defendantDeskHeading, shell().defendantDeskHeading);
    setText(refs.defendantDeskSubtitle, shell().defendantDeskSubtitle);
    setText(refs.defendantDeskTag, shell().defendantDeskTag);
    if (refs.settingsBtn) refs.settingsBtn.setAttribute("aria-label", shell().railGovernanceLabel);
    setText(refs.settingsTitle, shell().settingsTitle);
    setText(refs.settingsDescription, shell().settingsDescription);
    setText(refs.languageLabel, shell().languageLabel);
    setText(refs.settingsModelLabel, shell().settingsModelLabel);
    setText(refs.settingsModelHint, shell().settingsModelHint);
    setText(refs.settingsSampleLabel, shell().settingsSampleLabel);
    setText(refs.settingsSampleHint, shell().settingsSampleHint);
    setText(refs.settingsNoteTitle, shell().settingsNoteTitle);
    setText(refs.settingsNoteText, shell().settingsNoteText);
    setText(refs.langZhHint, shell().langZhHint);
    setText(refs.langEnHint, shell().langEnHint);
    syncHeaderMeta();
    syncLanguageButtons();
  }

  function translateStatusMessage(text) {
    if (locale === "en") return text;
    if (text === "The hearing is complete. All attacks, defenses, and the judicial summary are now archived on the board.") {
      return "庭审已完成，攻防、质证与法官归纳已经归档到主舞台。";
    }
    if (text === "Streaming request failed.") return "流式请求失败。";
    if (text === "Request failed.") return "请求失败。";
    if (text === "Resource not found.") return "请求的资源不存在。";
    if (text === "caseText cannot be empty.") return "案件文本不能为空。";
    if (text === "Request body is not valid JSON." || text === "Invalid JSON body.") return "请求体不是合法 JSON。";
    if (text.includes("Missing API key")) return "缺少 API 密钥。请在环境变量或 .env 中配置 LLM_API_KEY。";
    if (text.startsWith("Model call failed:")) {
      return `模型调用失败：${text.slice("Model call failed:".length).trim()}`;
    }
    const noDisplay = text.match(/^(.+?) returned no displayable content\.$/);
    if (noDisplay) {
      return `${agentName(noDisplay[1].trim())} 未返回可展示的庭审内容。`;
    }
    if (text === "Please add case materials before starting the hearing.") return "请先填写案情材料再开始庭审。";
    if (
      text ===
      "The courtroom is arranging issue lanes. Plaintiff and defendant desks are now on standby."
    ) {
      return "法庭正在安排争点与主舞台，原告与被告席已就位。";
    }
    if (/^Connected \d+ courtroom roles\./.test(text)) {
      return text.replace(/^Connected (\d+) courtroom roles.*$/, "已连接 $1 个法庭角色，对抗式庭审链路已启动。");
    }
    if (/\bis drafting this round\b/.test(text)) {
      const drafting = text.match(/^(.+?) is drafting this round\./);
      if (drafting) {
        return `${agentName(drafting[1].trim())} 正在生成本轮观点，右侧卷宗会同步展示当前提示链。`;
      }
    }
    return text;
  }

  function renderDynamicLocale() {
    const isComplete = typeof currentPhaseOrder === "number" && currentPhaseOrder >= phaseDefinitions.length;
    if (!currentPhaseOrder) {
      setText(refs.phaseProgressCurrent, shell().awaitingTitle);
      setText(refs.phaseProgressHint, shell().awaitingHint);
    } else if (isComplete) {
      setText(refs.phaseProgressCurrent, shell().completeTitle);
      setText(refs.phaseProgressHint, shell().completeHint);
    } else {
      const phase = phaseDefinitions[currentPhaseOrder - 1];
      setText(refs.phaseProgressCurrent, phaseName(phase?.phase || ""));
      setText(refs.phaseProgressHint, phaseHint(phase?.hint || ""));
    }

    // Three columns × five phases share the same PHASES row order; index must wrap (PHASES[5] is undefined).
    document.querySelectorAll(".phase-progress-label").forEach((node, index) => {
      const phase = PHASES[index % PHASES.length];
      setText(node, locale === "zh" ? phase.zh : phase.en);
    });
    document.querySelectorAll(".phase-label").forEach((node, index) => {
      const phase = PHASES[index % PHASES.length];
      setText(node, locale === "zh" ? phase.zh : phase.en);
    });
    document.querySelectorAll(".phase-hint").forEach((node, index) => {
      const phase = PHASES[index % PHASES.length];
      setText(node, locale === "zh" ? phase.hintZh : phase.hintEn);
    });
    document.querySelectorAll(".phase-ghost").forEach((node) => {
      node.innerHTML = locale === "zh"
        ? "这一席位在当前阶段保持留白。<br>留白能让对抗节奏更清晰。"
        : "This lane is intentionally quiet in this phase.<br>Empty space keeps the adversarial timing legible.";
    });

    document.querySelectorAll(".timeline-card").forEach((card) => {
      const agent = card.dataset.agentName;
      const top = card.firstElementChild;
      const phaseNode = top?.firstElementChild;
      const badge = top?.lastElementChild;
      const title = top?.nextElementSibling;
      const role = title?.nextElementSibling;
      const footer = card.lastElementChild;
      const chip = footer?.firstElementChild;
      const inspect = footer?.lastElementChild;
      const data = agentStore.get(agent) || plannedRounds.find((item) => item.name === agent);

      if (phaseNode && data?.phase) setText(phaseNode, phaseName(data.phase));
      if (title && agent) setText(title, agentName(agent));
      if (role && data?.role) setText(role, roleText(data.role));
      if (badge) {
        const raw = badge.textContent.trim();
        if (raw === "Awaiting" || raw === shell().statusAwaiting) setText(badge, shell().statusAwaiting);
        if (raw === "Streaming" || raw === shell().statusStreaming) setText(badge, shell().statusStreaming);
        if (raw === "Filed" || raw === shell().statusFiled) setText(badge, shell().statusFiled);
        if (raw === "Verdict" || raw === shell().statusVerdict) setText(badge, shell().statusVerdict);
      }
      if (chip) {
        chip.innerHTML = chip.innerHTML
          .replace("Ready for Court Call", shell().readyForCourt)
          .replace("Live Debate", shell().liveDebate)
          .replace("Bench filed", locale === "zh" ? "法官归档" : "Bench filed")
          .replace("Round filed", locale === "zh" ? "本轮归档" : "Round filed");
      }
      if (inspect) inspect.innerHTML = inspect.innerHTML.replace("Inspect", shell().inspect);
    });

    document.querySelectorAll(".inspector-tab").forEach((node) => {
      const key = node.dataset.inspectorTab;
      if (key === "dossier") setText(node, shell().tabDossier);
      if (key === "growth") setText(node, shell().tabGrowth);
      if (key === "prompt-chain") setText(node, shell().tabPrompt);
    });

    document.querySelectorAll("[data-inspector-label]").forEach((node) => {
      const key = node.getAttribute("data-inspector-label") || node.dataset.inspectorLabel;
      const label = key && shell().labels[key];
      if (label) setText(node, label);
    });

    document.querySelectorAll("[data-inspector-value='phase']").forEach((node) => setText(node, phaseName(node.textContent.trim())));
    document.querySelectorAll("[data-inspector-value='inheritance']").forEach((node) => setText(node, formatRounds(numberValue(node.textContent))));
    document.querySelectorAll("[data-inspector-value='mission']").forEach((node) => setText(node, roleText(node.textContent.trim())));
    document.querySelectorAll("[data-inspector-value='outcome']").forEach((node) => setText(node, outcomeText(node.dataset.outcome || node.textContent.trim())));
    document.querySelectorAll("[data-profile-label='side']").forEach((node) => {
      const side = node.closest("[data-profile-side]")?.dataset.profileSide;
      if (locale === "zh") {
        setText(node, side === "plaintiff" ? "原告律师" : "被告律师");
      } else {
        setText(node, side === "plaintiff" ? "Plaintiff" : "Defendant");
      }
    });
    document.querySelectorAll("[data-profile-label='hearingCount']").forEach((node) => setText(node, shell().totalHearings));
    document.querySelectorAll("[data-profile-value='hearingCount']").forEach((node) => setText(node, formatHearings(numberValue(node.textContent))));
    document.querySelectorAll("[data-profile-value='outcome']").forEach((node) =>
      setText(node, outcomeText(node.dataset.outcome || node.textContent.trim()))
    );

    const inspectorMeta = document.querySelectorAll("#inspectorMeta span");
    if (inspectorMeta[0]) setText(inspectorMeta[0], phaseName(inspectorMeta[0].textContent.trim()));
    if (inspectorMeta[2]) {
      const n = numberValue(inspectorMeta[2].textContent);
      setText(inspectorMeta[2], locale === "zh" ? `已继承 ${n} 轮` : `Inherited ${n} rounds`);
    }

    if (selectedAgentName) {
      setText(refs.inspectorTitle, agentName(selectedAgentName));
    } else {
      setText(refs.inspectorTitle, shell().inspectorTitle);
      const emptyMeta = document.querySelector("#inspectorMeta span");
      if (emptyMeta) setText(emptyMeta, shell().emptyCard);
      const emptyBody = document.querySelector("#inspectorBody p");
      if (emptyBody) setText(emptyBody, shell().emptyHint);
    }

    document.querySelectorAll("pre").forEach((node) => {
      if (node.textContent.trim() === "No content yet." && locale === "zh") {
        setText(node, shell().noContent);
      }
      if (node.textContent.trim() === "尚无内容。" && locale === "en") {
        setText(node, shell().noContent);
      }
    });

    if (refs.statusMessage) {
      refs.statusMessage.textContent = translateStatusMessage(refs.statusMessage.textContent.trim());
    }
  }

  function runLocalePass() {
    applyShellText();
    renderDynamicLocale();
    if (typeof window.__courtRefreshReviewPage === "function") {
      window.__courtRefreshReviewPage();
    }
    if (typeof window.__courtSyncCaseSample === "function") {
      window.__courtSyncCaseSample();
    }
  }

  function flushLocale() {
    runLocalePass();
  }

  function scheduleTranslate() {
    if (scheduleTranslateRaf) return;
    scheduleTranslateRaf = requestAnimationFrame(() => {
      scheduleTranslateRaf = 0;
      runLocalePass();
    });
  }

  function setLocale(nextLocale, persist = true) {
    locale = nextLocale === "en" ? "en" : "zh";
    if (persist) localStorage.setItem(STORAGE.locale, locale);
    applyProfileSeeds();
    applyPhaseLocale();
    if (typeof window.__courtRenderProfileRail === "function") {
      window.__courtRenderProfileRail();
    }
    scheduleTranslate();
  }

  function setSettingsOpen(open) {
    refs.overlay.classList.toggle("is-open", open);
    refs.panel.classList.toggle("is-open", open);
  }

  function bindEvents() {
    refs.settingsBtn?.addEventListener("click", () => setSettingsOpen(true));
    refs.closeSettingsBtn?.addEventListener("click", () => setSettingsOpen(false));
    refs.overlay.addEventListener("click", () => setSettingsOpen(false));
    refs.langZhBtn?.addEventListener("click", () => setLocale("zh"));
    refs.langEnBtn?.addEventListener("click", () => setLocale("en"));
    refs.modelInput?.addEventListener("input", () => {
      localStorage.setItem(STORAGE.model, refs.modelInput.value);
      syncHeaderMeta();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setSettingsOpen(false);
    });

    new MutationObserver(() => scheduleTranslate()).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true
    });
  }

  function initModel() {
    const savedModel = localStorage.getItem(STORAGE.model);
    if (savedModel && refs.modelInput) refs.modelInput.value = savedModel;
  }

  initModel();
  bindEvents();
  setSettingsOpen(false);
  setLocale(locale, false);

  function openSettingsFromHash() {
    if (location.hash === "#open-settings") {
      setSettingsOpen(true);
      history.replaceState(null, "", location.pathname + location.search);
    }
  }
  openSettingsFromHash();
  window.addEventListener("hashchange", openSettingsFromHash);
  window.__courtAgentName = agentName;
  window.__courtScheduleTranslate = scheduleTranslate;
  window.__courtFlushLocale = flushLocale;
})();
