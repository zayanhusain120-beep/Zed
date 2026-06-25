import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useListProjects } from "@workspace/api-client-react";
import { Grid3X3, LogOut, PanelLeft, AlertTriangle, Clock, CheckCircle2, Send } from "lucide-react";
import { getListProjectsQueryKey } from "@workspace/api-client-react";

const MY_PROJECTS_PARAMS = { claimedBy: "worker" } as const;

function signOut() {
  localStorage.removeItem("zedengine_role");
  window.dispatchEvent(new Event("zedengine_role_change"));
}

/* Status → display info */
type StatusInfo = { label: string; icon: React.ReactNode; order: number };

function getStatusInfo(status: string): StatusInfo {
  switch (status) {
    case "revision":
      return {
        label: "Returned — Action Needed",
        icon: <AlertTriangle className="w-3 h-3 text-orange-400" />,
        order: 0,
      };
    case "submitted":
      return {
        label: "Submitted for Review",
        icon: <Send className="w-3 h-3 text-amber-400" />,
        order: 1,
      };
    case "claimed":
      return {
        label: "In Progress",
        icon: <Clock className="w-3 h-3 text-blue-400" />,
        order: 2,
      };
    case "approved":
    case "paid":
      return {
        label: "Approved & Closed",
        icon: <CheckCircle2 className="w-3 h-3 text-emerald-400" />,
        order: 3,
      };
    default:
      return { label: status, icon: null, order: 99 };
  }
}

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

  // Sort projects: revision → submitted → claimed → approved/paid
  const sortedProjects = [...(myProjects ?? [])].sort((a, b) => {
    return getStatusInfo(a.status).order - getStatusInfo(b.status).order;
  });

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
          <div className="px-2">
            <Link href="/dashboard">
              <div
                className={`flex items-center gap-2.5 px-2 py-2 rounded-lg cursor-pointer transition-colors text-[13px] ${
                  location === "/dashboard"
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                } ${collapsed ? "justify-center" : ""}`}
              >
                <Grid3X3 className="w-4 h-4 shrink-0" />
                {!collapsed && <span>Browse Projects</span>}
              </div>
            </Link>
          </div>

          {/* My Projects */}
          {sortedProjects.length > 0 && (
            <div className="mt-4">
              {!collapsed && (
                <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-muted-foreground px-4 mb-2">
                  My Projects
                </p>
              )}
              <div className="space-y-0.5 px-2">
                {sortedProjects.map((p) => {
                  const info = getStatusInfo(p.status);
                  const active = isActive(`/projects/${p.id}`);
                  return (
                    <Link key={p.id} href={`/projects/${p.id}`}>
                      <div
                        className={`flex items-start gap-2.5 px-2 py-2.5 rounded-lg cursor-pointer transition-colors ${
                          active
                            ? "bg-secondary text-foreground"
                            : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                        }`}
                      >
                        <span className="shrink-0 mt-0.5">{info.icon}</span>
                        {!collapsed && (
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] truncate leading-tight">{p.title}</p>
                            <p className={`text-[10px] truncate mt-0.5 leading-tight ${
                              p.status === "revision"
                                ? "text-orange-400/80"
                                : p.status === "submitted"
                                ? "text-amber-400/80"
                                : p.status === "approved" || p.status === "paid"
                                ? "text-emerald-400/70"
                                : "text-muted-foreground/70"
                            }`}>
                              {info.label}
                            </p>
                          </div>
                        )}
                      </div>
                    </Link>
                  );
                })}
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
