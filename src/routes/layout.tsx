import { Outlet } from "react-router";
import { Sidebar } from "../components/Sidebar";

export default function Layout() {
  return (
    <div className="flex h-full bg-slate-900 dark:bg-slate-900">
      <Sidebar />
      <main className="flex-1 overflow-auto p-8">
        <Outlet />
      </main>
    </div>
  );
}
