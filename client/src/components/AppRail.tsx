import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { railNavBottom, railNavTop, railSettingsLink, type RailNavItem } from "../navConfig";

const STORAGE_KEY = "court_app_rail_collapsed";

/** 整理稿独立路由 /drafts 与「我的纠纷」同一业务域，侧栏高亮「我的纠纷」 */
function mattersFamilyActive(pathname: string): boolean {
  return pathname.startsWith("/matters") || pathname.startsWith("/drafts") || pathname.startsWith("/cases/new");
}

function NavItem({
  item,
  pathname,
}: {
  item: Extract<RailNavItem, { kind: "link" }>;
  pathname: string;
}) {
  if (item.to === "/matters") {
    const active = mattersFamilyActive(pathname);
    return (
      <NavLink
        to="/matters"
        className={() => `app-rail__item${active ? " app-rail__item--active" : ""}`}
      >
        <iconify-icon icon={item.icon} className="app-rail__ico" />
        <span className="app-rail__label">{item.label}</span>
      </NavLink>
    );
  }

  return (
    <NavLink
      to={item.to}
      end={
        item.to === "/consult" ||
        item.to === "/courtroom" ||
        item.to === "/review"
      }
      className={({ isActive }) => `app-rail__item${isActive ? " app-rail__item--active" : ""}`}
    >
      <iconify-icon icon={item.icon} className="app-rail__ico" />
      <span className="app-rail__label">{item.label}</span>
    </NavLink>
  );
}

function DevItem({ item }: { item: Extract<RailNavItem, { kind: "dev" }> }) {
  return (
    <span className="app-rail__item app-rail__item--dev" role="presentation">
      <iconify-icon icon={item.icon} className="app-rail__ico" />
      <span className="app-rail__label">{item.label}</span>
      {item.badge ? <span className="app-rail__badge">{item.badge}</span> : null}
    </span>
  );
}

function renderBlock(items: RailNavItem[], pathname: string) {
  return items.map((item, i) => {
    if (item.kind === "section") {
      return (
        <div key={`s-${i}`} className="app-rail__section-title">
          {item.label}
        </div>
      );
    }
    if (item.kind === "divider") {
      return <div key={`d-${i}`} className="app-rail__divider" role="presentation" />;
    }
    if (item.kind === "dev") {
      return <DevItem key={`v-${i}`} item={item} />;
    }
    return <NavItem key={item.to + i} item={item} pathname={pathname} />;
  });
}

export default function AppRail() {
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.dataset.appRailCollapsed = collapsed ? "1" : "0";
  }, [collapsed]);

  const toggle = () => {
    setCollapsed((c) => {
      const n = !c;
      try {
        localStorage.setItem(STORAGE_KEY, n ? "1" : "0");
      } catch {
        /* ignore */
      }
      return n;
    });
  };

  return (
    <aside
      id="appRail"
      className={`app-rail${collapsed ? " app-rail--collapsed" : ""}`}
      aria-label="站点导航"
    >
      <div className="app-rail__top">
        <button
          type="button"
          id="appRailToggle"
          className="app-rail__toggle"
          aria-expanded={!collapsed}
          aria-controls="appRail"
          aria-label={collapsed ? "展开主导航" : "收起主导航"}
          onClick={toggle}
        >
          <iconify-icon icon="lucide:chevrons-left" className="app-rail__toggle-icon--open" />
          <iconify-icon icon="lucide:chevrons-right" className="app-rail__toggle-icon--shut" />
        </button>
      </div>
      <div className="app-rail__scroll custom-scroll">
        {renderBlock(railNavTop, pathname)}
        {renderBlock(railNavBottom, pathname)}
      </div>
      <div className="app-rail__footer">
        <div className="app-rail__section-title">设置</div>
        <NavLink
          to={railSettingsLink.to}
          className={({ isActive }) => `app-rail__item${isActive ? " app-rail__item--active" : ""}`}
        >
          <iconify-icon icon={railSettingsLink.icon} className="app-rail__ico" />
          <span className="app-rail__label">{railSettingsLink.label}</span>
        </NavLink>
      </div>
    </aside>
  );
}
