import { createBrowserRouter, Navigate } from "react-router-dom";
import AppShell from "./layout/AppShell";
import ConsultPage from "./pages/ConsultPage";
import MattersPage from "./pages/MattersPage";
import DraftsListPage from "./pages/DraftsListPage";
import DraftEditPage from "./pages/DraftEditPage";
import PromptContextPage from "./pages/PromptContextPage";
import SettingsPage from "./pages/SettingsPage";
import CourtroomPage from "./pages/CourtroomPage";
import ReviewPage from "./pages/ReviewPage";
import NewCasePage from "./pages/NewCasePage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/consult" replace /> },
      { path: "consult", element: <ConsultPage /> },
      { path: "matters", element: <MattersPage /> },
      { path: "cases/new", element: <NewCasePage /> },
      { path: "drafts", element: <DraftsListPage /> },
      { path: "drafts/:briefId", element: <DraftEditPage /> },
      { path: "prompt-context", element: <PromptContextPage /> },
      { path: "settings", element: <SettingsPage /> },
      { path: "courtroom", element: <CourtroomPage /> },
      { path: "review", element: <ReviewPage /> },
    ],
  },
]);
