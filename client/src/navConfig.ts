/** 与 docs/page-designs/app-shell.md MVP 主导航一致 */

export type RailNavItem =
  | { kind: "link"; to: string; label: string; icon: string; external?: boolean }
  | { kind: "divider" }
  | { kind: "section"; label: string }
  | { kind: "dev"; label: string; icon: string; badge?: string };

/** 与 Superdesign 规范稿（Legal Consult Spec Alignment 等）分区文案、图标一致 */
export const railNavTop: RailNavItem[] = [
  { kind: "section", label: "法律事务" },
  { kind: "link", to: "/consult", label: "法律咨询", icon: "lucide:message-square" },
  { kind: "link", to: "/matters", label: "我的纠纷", icon: "lucide:briefcase" },
  { kind: "link", to: "/courtroom", label: "庭审大厅", icon: "lucide:scale" },
  { kind: "link", to: "/prompt-context", label: "上下文与 Prompt", icon: "lucide:binary" },
];

export const railNavBottom: RailNavItem[] = [
  { kind: "divider" },
  { kind: "section", label: "归档" },
  { kind: "link", to: "/review", label: "庭审归档", icon: "lucide:archive" },
];

/** 侧栏底栏固定区（与稿图 #appRail 底部分区一致） */
export const railSettingsLink = {
  to: "/settings",
  label: "系统设置",
  icon: "lucide:settings",
} as const;
