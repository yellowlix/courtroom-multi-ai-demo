import { Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import AppRail from "../components/AppRail";
import AppTopBar from "../components/AppTopBar";
import { TopBarActionsProvider } from "../context/TopBarActionsContext";
import { useTopBarActions } from "../context/topBarActions";

function AppShellInner() {
  const { actions } = useTopBarActions();
  const { pathname } = useLocation();
  const fullBleed = pathname === "/courtroom" || pathname === "/review";

  useEffect(() => {
    const route = pathname || "/";
    const page = route.replace(/^\//, "").split("/")[0] || "home";
    document.documentElement.dataset.appRoute = route;
    document.body.dataset.appPage = page;
    return () => {
      delete document.documentElement.dataset.appRoute;
      delete document.body.dataset.appPage;
    };
  }, [pathname]);

  return (
    <div className="min-h-screen relative overflow-hidden">
      <div id="appShell" className="min-h-screen flex flex-row relative z-10">
        <AppRail />
        <div className="flex-1 flex flex-col min-h-0 min-w-0">
          <AppTopBar actions={actions} />
          <div id="contentShell" className="app-main-scroll custom-scroll">
            <div
              className={
                fullBleed
                  ? "p-4 md:p-6 w-full max-w-none min-h-0"
                  : "p-6 md:p-8 max-w-[1200px] mx-auto w-full"
              }
            >
              <Outlet />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AppShell() {
  return (
    <TopBarActionsProvider>
      <AppShellInner />
    </TopBarActionsProvider>
  );
}
