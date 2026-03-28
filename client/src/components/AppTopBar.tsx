import { Link, useLocation } from "react-router-dom";
import { getBreadcrumbDisplay } from "../breadcrumb";

type Props = {
  /** 右侧操作区：各页传入，勿与侧栏重复 */
  actions?: React.ReactNode;
};

/**
 * 顶栏：与 Superdesign 规范稿一致——单行「当前 / 标题 / 路径徽章」+ 可选本页操作。
 * 庭审大厅与归档页增加「首页 → 当前页」链（入口 /consult），与侧栏导航不重复。
 */
export default function AppTopBar({ actions }: Props) {
  const { pathname, search } = useLocation();
  const { title, pathDisplay } = getBreadcrumbDisplay(pathname, search);
  const hallCrumbs = pathname === "/courtroom" || pathname === "/review";

  return (
    <header
      id="headerBar"
      className="sticky top-0 z-40 h-16 min-h-[4rem] shrink-0 flex items-center justify-between gap-4 px-6 md:px-8 border-b border-[rgba(56,31,16,0.1)] bg-[rgba(255,246,232,0.88)] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]"
    >
      <div id="headerIdentity" className="flex items-center gap-3 min-w-0 text-[13px] font-semibold text-muted">
        <span className="shrink-0 opacity-45 uppercase tracking-[0.2em] text-[10px] font-bold">当前</span>
        {hallCrumbs ? (
          <nav className="flex items-center gap-2 min-w-0 text-[13px] font-semibold" aria-label="面包屑">
            <Link
              to="/consult"
              className="shrink-0 text-muted hover:text-ink transition-colors underline-offset-4 hover:underline decoration-[rgba(167,131,66,0.5)]"
            >
              首页
            </Link>
            <span className="shrink-0 text-muted/45 font-normal" aria-hidden>
              /
            </span>
            <span className="text-ink truncate">{title}</span>
          </nav>
        ) : (
          <span className="text-ink truncate">{title}</span>
        )}
        <span className="shrink-0 px-2 py-0.5 rounded-md bg-[rgba(56,31,16,0.05)] font-mono text-[10px] font-medium text-muted tracking-wide opacity-85">
          {pathDisplay}
        </span>
      </div>
      {actions ? (
        <div id="headerActions" className="flex items-center justify-end gap-3 flex-wrap shrink-0">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
