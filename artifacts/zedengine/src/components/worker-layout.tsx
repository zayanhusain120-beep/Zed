import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useListProjects } from "@workspace/api-client-react";
import { Grid3X3, LogOut, PanelLeft, Circle } from "lucide-react";
import { getListProjectsQueryKey } from "@workspace/api-client-react";

const MY_PROJECTS_PARAMS = { claimedBy: "worker" } as const;

function signOut() {
  localStorage.removeItem("zedengine_role");
  window.dispatchEvent(new Event("zedengine_role_change"));
}

const STATUS_COLOR: Record<string, string> = {
  available: "text-zinc-500",
  claimed: "text-blue-400",
  submitted: "text-amber-400",
  revision: "text-orange-400",
  approved: "text-emerald-400",
  paid: "text-emerald-400",
};

export function WorkerLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem("zedengine_sidebar_collapsed") === "true";
  });
  const [, setLocation] = useLocation();
  const [location] = useLocation();

  const { data: myProjects } = useListProjects(MY_PROJECTS_PARAMS, {
    query: {
      queryKey: getListProjectsQueryKey(MY_PROJECTS_PARAMS),
      refetchInterval: 15000,
    },
  });

  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("zedengine_sidebar_collapsed", String(next));
      return next;
    });
  };

  const isActive = (href: string) => location === href || location.startsWith(href + "/");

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
              ZedEngine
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
          {/* Browse */}
          <NavRow
            href="/dashboard"
            icon={<Grid3X3 className="w-4 h-4 shrink-0" />}
            label="Browse Projects"
            collapsed={collapsed}
            active={location === "/dashboard"}
          />

          {/* My Projects */}
          {myProjects && myProjects.length > 0 && (
            <div className="mt-4">
              {!collapsed && (
                <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-muted-foreground px-4 mb-2">
                  My Projects
                </p>
              )}
              <div className="space-y-0.5 px-2">
                {myProjects.map((p) => (
                  <Link key={p.id} href={`/projects/${p.id}`}>
                    <div
                      className={`flex items-center gap-2.5 px-2 py-2 rounded-lg cursor-pointer transition-colors text-sm ${
                        isActive(`/projects/${p.id}`)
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
        </nav>

        {/* Footer */}
        <div className="border-t border-border p-2">
          <button
            onClick={() => {
              signOut();
              setLocation("/");
            }}
            className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-[13px] text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors ${collapsed ? "justify-center" : ""}`}
            data-testid="button-logout"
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
