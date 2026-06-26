import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import { LayoutGrid, LogOut, PanelLeft, Plus, Circle, Users } from "lucide-react";

const ACTIVE_PARAMS = { } as const;

const STATUS_COLOR: Record<string, string> = {
  available: "text-zinc-600",
  claimed: "text-blue-400",
  submitted: "text-amber-400",
  revision: "text-orange-400",
  approved: "text-emerald-400",
  paid: "text-zinc-500",
};

function signOut() {
  localStorage.removeItem("zedengine_role");
  window.dispatchEvent(new Event("zedengine_role_change"));
}

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem("zedengine_admin_sidebar_collapsed") === "true";
  });
  const [, setLocation] = useLocation();
  const [location] = useLocation();

  const { data: projects } = useListProjects(ACTIVE_PARAMS, {
    query: {
      queryKey: getListProjectsQueryKey(ACTIVE_PARAMS),
      refetchInterval: 15000,
    },
  });

  // Show claimed/active projects in sidebar (not plain available or paid)
  const activeProjects = projects?.filter(
    (p) => p.status !== "available" && p.status !== "paid",
  );
  const allProjects = projects;

  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("zedengine_admin_sidebar_collapsed", String(next));
      return next;
    });
  };

  const isActive = (href: string) =>
    location === href || location.startsWith(href + "/");

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <aside
        className={`${collapsed ? "w-[60px]" : "w-[240px]"} flex flex-col flex-shrink-0 border-r border-border bg-card transition-[width] duration-200 ease-in-out overflow-hidden`}
      >
        {/* Header */}
        <div
          className={`flex items-center border-b border-border h-14 ${collapsed ? "justify-center px-0" : "justify-between px-4"}`}
        >
          {!collapsed && (
            <span className="text-[13px] font-semibold tracking-tight text-foreground/90">
              ZedEngine <span className="text-[10px] text-muted-foreground ml-1 font-normal">Admin</span>
            </span>
          )}
          <button
            onClick={toggle}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            aria-label="Toggle sidebar"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3">
          {/* Overview */}
          <NavRow
            href="/admin"
            icon={<LayoutGrid className="w-4 h-4 shrink-0" />}
            label="Overview"
            collapsed={collapsed}
            active={location === "/admin"}
          />

          {/* New Project */}
          <NavRow
            href="/admin/projects/new"
            icon={<Plus className="w-4 h-4 shrink-0" />}
            label="New Project"
            collapsed={collapsed}
            active={location === "/admin/projects/new"}
          />

          {/* Workers */}
          <NavRow
            href="/admin/workers"
            icon={<Users className="w-4 h-4 shrink-0" />}
            label="Workers"
            collapsed={collapsed}
            active={isActive("/admin/workers")}
          />

          {/* Active Projects */}
          {activeProjects && activeProjects.length > 0 && (
            <div className="mt-4">
              {!collapsed && (
                <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-muted-foreground px-4 mb-2">
                  Active
                </p>
              )}
              <div className="space-y-0.5 px-2">
                {activeProjects.map((p) => (
                  <Link key={p.id} href={`/admin/projects/${p.id}`}>
                    <div
                      className={`flex items-center gap-2.5 px-2 py-2 rounded-lg cursor-pointer transition-colors text-sm ${
                        isActive(`/admin/projects/${p.id}`)
                          ? "bg-secondary text-foreground"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                      }`}
                    >
                      <Circle
                        className={`w-2.5 h-2.5 shrink-0 fill-current ${STATUS_COLOR[p.status] ?? "text-zinc-500"}`}
                      />
                      {!collapsed && (
                        <span className="truncate text-[13px]">{p.title}</span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* All Projects (if any available/paid worth seeing) */}
          {allProjects && allProjects.filter(p => p.status === "available").length > 0 && (
            <div className="mt-4">
              {!collapsed && (
                <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-muted-foreground px-4 mb-2">
                  Available
                </p>
              )}
              <div className="space-y-0.5 px-2">
                {allProjects.filter(p => p.status === "available").map((p) => (
                  <Link key={p.id} href={`/admin/projects/${p.id}`}>
                    <div
                      className={`flex items-center gap-2.5 px-2 py-2 rounded-lg cursor-pointer transition-colors text-sm ${
                        isActive(`/admin/projects/${p.id}`)
                          ? "bg-secondary text-foreground"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                      }`}
                    >
                      <Circle className="w-2.5 h-2.5 shrink-0 fill-current text-zinc-600" />
                      {!collapsed && (
                        <span className="truncate text-[13px]">{p.title}</span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </nav>

        {/* Footer */}
        <div className="border-t border-border p-2">
          <button
            onClick={() => {
              signOut();
              setLocation("/");
            }}
            className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-[13px] text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors ${collapsed ? "justify-center" : ""}`}
            data-testid="button-logout-admin"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Log out</span>}
          </button>
        </div>
      </aside>

      {/* Content */}
      <main className="flex-1 overflow-y-auto min-w-0">{children}</main>
    </div>
  );
}

function NavRow({
  href,
  icon,
  label,
  collapsed,
  active,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  collapsed: boolean;
  active: boolean;
}) {
  return (
    <div className="px-2">
      <Link href={href}>
        <div
          className={`flex items-center gap-2.5 px-2 py-2 rounded-lg cursor-pointer transition-colors text-[13px] ${
            active
              ? "bg-secondary text-foreground"
              : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
          } ${collapsed ? "justify-center" : ""}`}
        >
          {icon}
          {!collapsed && <span>{label}</span>}
        </div>
      </Link>
    </div>
  );
}
