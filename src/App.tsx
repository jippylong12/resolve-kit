import { createHashRouter, RouterProvider } from "react-router";
import { useUpdateCheck } from "./hooks/useUpdateCheck";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Layout from "./routes/layout";
import ProjectsPage from "./routes/projects";
import IssueListPage from "./routes/projects/[id]/issues/index";
import IssueDetailPage from "./routes/projects/[id]/issues/[number]";
import FocusPage from "./routes/projects/[id]/issues/[number]/focus";
import ProjectSettingsPage from "./routes/projects/[id]/settings";
import AnalyticsPage from "./routes/analytics";
import NotificationsPage from "./routes/notifications";
import SettingsPage from "./routes/settings";
import TerminalPage from "./routes/terminal";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

const router = createHashRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <ProjectsPage /> },
      { path: "projects", element: <ProjectsPage /> },
      { path: "projects/:projectId/issues", element: <IssueListPage /> },
      { path: "projects/:projectId/issues/:issueNumber", element: <IssueDetailPage /> },
      { path: "projects/:projectId/issues/:issueNumber/focus", element: <FocusPage /> },
      { path: "projects/:projectId/settings", element: <ProjectSettingsPage /> },
      { path: "analytics", element: <AnalyticsPage /> },
      { path: "notifications", element: <NotificationsPage /> },
      { path: "settings", element: <SettingsPage /> },
      { path: "terminal", element: <TerminalPage /> },
    ],
  },
]);

export default function App() {
  useUpdateCheck();
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
