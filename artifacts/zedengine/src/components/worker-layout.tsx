import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import {
  Home, Mail, Briefcase, LogOut, PanelLeft, AlertTriangle, Clock,
  CheckCircle2, Send, DollarSign, User, FlaskConical,
} from "lucide-react";

function signOut() {
  localStorage.removeItem("zedengine_role");
  window.dispatchEvent(new Event("zedengine_role_change"));
}

function getProfile(): any {
  try {
    const raw = localStorage.getItem("zedengine_profile");
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function getWorkerId(): string {
  return localStorage.getItem("zedengine_worker_id") ?? "";
}

type StatusInfo = { label: string; icon: React.ReactNode; order: number };

function getStatusInfo(status: string): StatusInfo {
  switch (status) {
    case "revisions_requested":
      return { label: "Revisions Requested", icon: <AlertTriangle className="w-3 h-3 text-orange-400" />, order: 0 };
    case "needs_review":
      return { label: "Submitted for Review", icon: <Send className="w-3 h-3 text-amber-400" />, order: 1 };
    case "claimed":
      return { label: "In Progress", icon: <Clock className="w-3 h-3 text-blue-400" />, order: 2 };
    case "approved":
    case "complete":
      return { label: "Approved", icon: <CheckCircle2 className="w-3 h-3 text-emerald-400" />, order: 3 };
    case "paid":
      return { label: "Paid", icon: <DollarSign className="w-3 h-3 text-zinc-400" />, order: 4 };
    default:
      return { label: status, icon: null, order: 99 };
  }
}

function SampleModeBanner() {
  return (
    <div className="shrink-0 bg-amber-950/50 border-b border-amber-500/20 px-5 py-2.5 flex items-center gap-2.5">
      <FlaskConical className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span className="text-xs text-amber-300/80">
        <span className="font-semibold text-amber-300">Sample Mode</span>
        {" "}— Practice projects only. Complete and get approved to unlock the full catalog.
      </span>
    </div>
  );
}

function NavBadge({ count }: { count: number }) {
  if (!count || count <= 0) return null;
  return (
    <span className="ml-auto flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md bg-foreground/10 border border-border text-[10px] font-bold text-foreground/70 tabular-nums">
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function WorkerLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem("zedengine_sidebar_collapsed") === "true";
  });
  const [, setLocation] = useLocation();
  const [location] = useLocation();

  const profile = getProfile();
  const workerId = getWorkerId();
  const isSampleMode = !!profile?.sampleMode;

  const { data: allProjects } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey(), refetchInterval: 15000 } },
  );

  const myProjects = (allProjects ?? []).filter((p) => p.claimedBy === workerId);
  const inviteCount = myProjects.filter((p) => (p.status as string) === "invited").length;
  const inProgressCount = myProjects.filter((p) =>
    ["claimed", "needs_review", "revisions_requested"].includes(p.status),
  ).length;

  const ACTIVE_STATUSES = new Set([
    "claimed", "needs_review", "revisions_requested", "approved", "complete", "paid",
  ]);
  const activeProjects = myProjects.filter((p) => ACTIVE_STATUSES.has(p.status));

  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("zedengine_sidebar_collapsed", String(next));
      return next;
    });
  };

  const isActive = (href: string) => location === href || location.startsWith(href + "/");

  const sortedActive = [...activeProjects].sort(
    (a, b) => getStatusInfo(a.status).order - getStatusInfo(b.status).order,
  );

  const navItem = (
    href: string,
    icon: React.ReactNode,
    label: string,
    badge?: number,
  ) => (
    <Link href={href}>
      <div
        className={[
          "flex items-center gap-2.5 px-2 py-2 rounded-lg cursor-pointer transition-colors text-[13px]",
          isActive(href) ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary/60",
          collapsed ? "justify-center" : "",
        ].join(" ")}
      >
        <span className="shrink-0">{icon}</span>
        {!collapsed && <span className="flex-1 min-w-0 truncate">{label}</span>}
        {!collapsed && <NavBadge count={badge ?? 0} />}
      </div>
    </Link>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside
        className={`${collapsed ? "w-[60px]" : "w-[240px]"} flex flex-col flex-shrink-0 border-r border-border bg-card transition-[width] duration-200 ease-in-out overflow-hidden`}
      >
        {/* Header */}
        <div
          className={`flex items-center border-b border-border h-14 ${collapsed ? "justify-center px-0" : "justify-between px-4"}`}
        >
          {!collapsed && (
            <span className="text-[13px] font-semibold tracking-tight text-foreground/90">ZedEngine</span>
          )}
          <button
            onClick={toggle}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            aria-label="Toggle sidebar"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3">
          <div className="px-2 space-y-0.5">
            {navItem("/dashboard", <Home className="w-4 h-4" />, "Overview")}
            {navItem("/invites", <Mail className="w-4 h-4" />, "Project Invites", inviteCount)}
            {navItem("/active-projects", <Briefcase className="w-4 h-4" />, "Active Projects", inProgressCount)}
            {navItem("/profile", <User className="w-4 h-4" />, "Profile")}
          </div>

          {/* Active project quick links */}
          {sortedActive.length > 0 && (
            <div className="mt-4">
              {!collapsed && (
                <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-muted-foreground px-4 mb-2">
                  My Projects
                </p>
              )}
              <div className="space-y-0.5 px-2">
                {sortedActive.map((p) => {
                  const info = getStatusInfo(p.status);
                  const active = isActive(`/projects/${p.id}`);
                  const labelColor =
                    p.status === "revisions_requested"
                      ? "text-orange-400/80"
                      : p.status === "needs_review"
                      ? "text-amber-400/80"
                      : p.status === "approved" || p.status === "complete" || p.status === "paid"
                      ? "text-emerald-400/70"
                      : "text-muted-foreground/70";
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
                            <p className={`text-[10px] truncate mt-0.5 leading-tight ${labelColor}`}>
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
        <div className="border-t border-border p-2 space-y-1">
          {!collapsed &&
            (() => {
              if (!profile) return null;
              return (
                <div className="px-2 py-1.5">
                  <p className="text-[13px] font-medium text-foreground/90 truncate">{profile.name}</p>
                  <p className="text-[11px] text-muted-foreground font-mono truncate">{profile.handle}</p>
                </div>
              );
            })()}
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

      <main className="flex-1 overflow-hidden min-w-0 flex flex-col">
        {isSampleMode && <SampleModeBanner />}
        <div className="flex-1 overflow-y-auto">{children}</div>
      </main>
    </div>
  );
}
