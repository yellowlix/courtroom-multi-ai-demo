import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  LOCALE_STORAGE_KEY,
  MODEL_DEFAULT,
  MODEL_STORAGE_KEY,
  readLocaleFromStorage,
  readModelFromStorage,
} from "../lib/courtroomConstants";

/** 庭审相关偏好：推理模型与界面语言（与 POST /api/trial/stream 的 model、locale 一致） */
export default function SettingsPage() {
  const [model, setModel] = useState(readModelFromStorage);
  const [locale, setLocale] = useState<"zh" | "en">(readLocaleFromStorage);

  useEffect(() => {
    localStorage.setItem(MODEL_STORAGE_KEY, model.trim() || MODEL_DEFAULT);
  }, [model]);

  useEffect(() => {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    document.documentElement.lang = locale === "en" ? "en" : "zh-CN";
  }, [locale]);

  return (
    <div className="parchment-card rounded-[20px] p-6 space-y-6 max-w-[640px]">
      <h2 className="font-display text-2xl font-bold text-ink">设置</h2>
      <p className="text-[13px] text-muted leading-relaxed">
        以下为庭审大厅流式请求使用的参数；留空模型名时将使用默认{" "}
        <code className="text-[12px] font-mono">{MODEL_DEFAULT}</code>（服务端亦可配置兜底）。
      </p>

      <div className="space-y-2">
        <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-gold">推理模型 model</label>
        <input
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder={MODEL_DEFAULT}
          className="w-full bg-[rgba(255,250,240,0.65)] rounded-[18px] border border-[rgba(56,31,16,0.1)] px-4 py-3 text-[14px] text-ink font-mono"
        />
      </div>

      <div className="space-y-2">
        <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-gold">界面与输出语言 locale</label>
        <p className="text-[12px] text-muted">影响庭审提示与流式输出语言（zh / en）。</p>
        <div className="flex gap-2 max-w-xs">
          <button
            type="button"
            onClick={() => setLocale("zh")}
            className={`flex-1 rounded-[14px] border px-3 py-2.5 text-sm font-bold ${
              locale === "zh" ? "border-accent bg-accent/10 text-ink" : "border-[rgba(56,31,16,0.08)] text-muted"
            }`}
          >
            中文 zh
          </button>
          <button
            type="button"
            onClick={() => setLocale("en")}
            className={`flex-1 rounded-[14px] border px-3 py-2.5 text-sm font-bold ${
              locale === "en" ? "border-accent bg-accent/10 text-ink" : "border-[rgba(56,31,16,0.08)] text-muted"
            }`}
          >
            English en
          </button>
        </div>
      </div>

      <p className="text-[12px] text-muted border-t border-[rgba(56,31,16,0.08)] pt-4">
        侧栏折叠仍由左侧控件控制，记忆键 <code className="text-[11px] font-mono">court_app_rail_collapsed</code>。
      </p>

      <div>
        <Link
          to="/courtroom"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-accent text-white text-[13px] font-bold shadow-md hover:opacity-95"
        >
          返回庭审大厅
        </Link>
      </div>
    </div>
  );
}
