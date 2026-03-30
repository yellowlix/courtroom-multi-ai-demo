/** 与 docs/page-designs/ascii-conventions.md 面包屑格式对齐 */
export function getBreadcrumbDisplay(pathname: string, search: string): { title: string; pathDisplay: string } {
  const q = new URLSearchParams(search);
  if (pathname === "/consult") {
    return { title: "法律咨询", pathDisplay: "/consult" };
  }
  if (pathname === "/matters") {
    const tab = q.get("tab") || "drafts";
    const caseId = q.get("caseId");
    if (tab === "cases" && caseId) {
      return {
        title: "我的纠纷 > 案件",
        pathDisplay: `/matters?tab=cases&caseId=${caseId}`,
      };
    }
    if (tab === "cases") {
      return { title: "我的纠纷 > 案件", pathDisplay: "/matters?tab=cases" };
    }
    return { title: "我的纠纷 > 整理稿", pathDisplay: "/matters?tab=drafts" };
  }
  if (pathname === "/drafts") {
    return { title: "整理稿库", pathDisplay: "/drafts" };
  }
  if (pathname.startsWith("/drafts/")) {
    const id = pathname.slice("/drafts/".length) || "…";
    return { title: "整理稿编辑", pathDisplay: `/drafts/${id}` };
  }
  if (pathname === "/prompt-context") {
    return { title: "上下文与 Prompt", pathDisplay: "/prompt-context" };
  }
  if (pathname === "/settings") {
    return { title: "设置", pathDisplay: "/settings" };
  }
  if (pathname === "/cases/new") {
    return { title: "我的纠纷 > 新建案件", pathDisplay: "/cases/new" };
  }
  if (pathname === "/courtroom") {
    return { title: "庭审大厅", pathDisplay: "/courtroom" };
  }
  if (pathname === "/review") {
    return { title: "庭审归档", pathDisplay: "/review" };
  }
  return { title: "工作台", pathDisplay: pathname };
}
