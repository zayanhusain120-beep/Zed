import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import { LayoutGrid, LogOut, PanelLeft, Circle, Users, AlertCircle, ClipboardCheck, FlaskConical, Layers, FileCode } from "lucide-react";

const ALL_PARAMS = {} as const;

const STATUS_COLOR: Record<string, string> = {
  available:           "text-zinc-600",
  claimed:             "text-blue-400",
  needs_review:        "text-amber-400",
  revisions_requested: "text-orange-400",
  approved:            "text-emerald-400",
  complete:            "text-emerald-400",
  paid:                "text-zinc-500",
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

  const { data: projects } = useListProjects(ALL_PARAMS, {
    query: {
      queryKey: getListProjectsQueryKey(ALL_PARAMS),
      refetchInterval: 15000,
    },
  });

  const needsReviewProjects = projects?.filter(
    (p) => p.status === "needs_review" || p.status === "revisions_requested",
  ) ?? [];

  const inProgressProjects = projects?.filter(
    (p) => p.status === "claimed",
  ) ?? [];

  const openProjects = projects?.filter(
    (p) => p.status === "available",
  ) ?? [];

  const closedProjects = projects?.filter(
    (p) => p.status === "approved" || p.status === "complete" || p.status === "paid",
  ) ?? [];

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

          {/* File Management */}
          <NavRow
            href="/admin/file-management"
            icon={<FileCode className="w-4 h-4 shrink-0" />}
            label="File Management"
            collapsed={collapsed}
            active={isActive("/admin/file-management")}
          />

          {/* Projects */}
          <NavRow
            href="/admin/projects"
            icon={<Layers className="w-4 h-4 shrink-0" />}
            label="Projects"
            collapsed={collapsed}
            active={location === "/admin/projects"}
          />

          {/* Workers */}
          <NavRow
            href="/admin/workers"
            icon={<Users className="w-4 h-4 shrink-0" />}
            label="Workers"
            collapsed={collapsed}
            active={isActive("/admin/workers")}
          />

          {/* Screening */}
          <NavRow
            href="/admin/screening"
            icon={<ClipboardCheck className="w-4 h-4 shrink-0" />}
            label="Screening"
            collapsed={collapsed}
            active={isActive("/admin/screening")}
          />

          {/* Sample Project */}
          <NavRow
            href="/admin/sample-project"
            icon={<FlaskConical className="w-4 h-4 shrink-0" />}
            label="Sample Project"
            collapsed={collapsed}
            active={isActive("/admin/sample-project")}
          />

          {/* ── Needs Review — always at top, amber accent ── */}
          {needsReviewProjects.length > 0 && (
            <ProjectSection
              label="Needs Review"
              projects={needsReviewProjects}
              collapsed={collapsed}
              isActive={isActive}
              accent="amber"
            />
          )}

          {/* ── In Progress ── */}
          {inProgressProjects.length > 0 && (
            <ProjectSection
              label="In Progress"
              projects={inProgressProjects}
              collapsed={collapsed}
              isActive={isActive}
            />
          )}

          {/* ── Open ── */}
          {openProjects.length > 0 && (
            <ProjectSection
              label="Open"
              projects={openProjects}
              collapsed={collapsed}
              isActive={isActive}
            />
          )}

          {/* ── Closed ── */}
          {closedProjects.length > 0 && (
            <ProjectSection
              label="Closed"
              projects={closedProjects}
              collapsed={collapsed}
              isActive={isActive}
              muted
            />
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

/* ── Project section group ─────────────────────────────────────────────── */

function ProjectSection({
  label,
  projects,
  collapsed,
  isActive,
  accent,
  muted,
}: {
  label: string;
  projects: Array<{ id: number; title: string; status: string }>;
  collapsed: boolean;
  isActive: (href: string) => boolean;
  accent?: "amber";
  muted?: boolean;
}) {
  const labelColor = accent === "amber" ? "text-amber-400" : muted ? "text-zinc-600" : "text-muted-foreground";
  const dotColor   = accent === "amber" ? STATUS_COLOR["needs_review"] : undefined;

  return (
    <div className="mt-4">
      {!collapsed && (
        <div className="flex items-center gap-2 px-4 mb-2">
          {accent === "amber" && <AlertCircle className="w-3 h-3 text-amber-400 shrink-0" />}
          <p className={`text-[10px] uppercase tracking-[0.12em] font-semibold ${labelColor}`}>
            {label}
          </p>
          {accent === "amber" && (
            <span className="ml-auto text-[10px] font-bold bg-amber-500/20 text-amber-400 rounded-full px-1.5 py-0.5 leading-none">
              {projects.length}
            </span>
          )}
        </div>
      )}
      {collapsed && accent === "amber" && (
        <div className="flex justify-center mb-1">
          <span className="w-2 h-2 rounded-full bg-amber-400 ring-2 ring-amber-400/20" />
        </div>
      )}
      <div className="space-y-0.5 px-2">
        {projects.map((p) => {
          const active = isActive(`/admin/projects/${p.id}`);
          const itemColor = accent === "amber"
            ? active ? "bg-amber-500/10 text-amber-300" : "text-amber-400/80 hover:text-amber-300 hover:bg-amber-500/10"
            : muted
            ? active ? "bg-secondary text-muted-foreground" : "text-zinc-600 hover:text-muted-foreground hover:bg-secondary/60"
            : active ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary/60";

          return (
            <Link key={p.id} href={`/admin/projects/${p.id}`}>
              <div className={`flex items-center gap-2.5 px-2 py-2 rounded-lg cursor-pointer transition-colors text-sm ${itemColor}`}>
                <Circle
                  className={`w-2.5 h-2.5 shrink-0 fill-current ${dotColor ?? STATUS_COLOR[p.status] ?? "text-zinc-500"}`}
                />
                {!collapsed && (
                  <span className="truncate text-[13px]">{p.title}</span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ── Nav row ──────────────────────────────────────────────────────────── */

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
