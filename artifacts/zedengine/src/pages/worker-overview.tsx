import { useState, useMemo } from "react";
import { Link } from "wouter";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BellRing, Clock, ChevronRight, AlertTriangle, CheckCircle2,
  DollarSign, Mail, X, Star, FlaskConical,
} from "lucide-react";

/* ─── Helpers ────────────────────────────────────────────────────────────── */
function getWorkerId(): string {
  return localStorage.getItem("zedengine_worker_id") ?? "";
}

function getProfile(): any {
  try {
    const raw = localStorage.getItem("zedengine_profile");
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function useSampleMode() {
  return !!getProfile()?.sampleMode;
}

function getDismissed(): Set<string> {
  try {
    const raw = localStorage.getItem("zedengine_dismissed_notifs");
    return new Set(raw ? JSON.parse(raw) : []);
  } catch { return new Set(); }
}

function dismiss(id: string) {
  const set = getDismissed();
  set.add(id);
  localStorage.setItem("zedengine_dismissed_notifs", JSON.stringify([...set]));
}

/* ─── Countdown ──────────────────────────────────────────────────────────── */
function useCountdown(claimedAt: string | null | undefined) {
  const [now] = useState(() => Date.now());
  if (!claimedAt) return null;
  const deadline = new Date(claimedAt).getTime() + 48 * 3600 * 1000;
  const ms = deadline - now;
  if (ms <= 0) return { label: "Overdue", color: "text-red-400" };
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h < 6) return { label: `${h}h ${m}m left`, color: "text-red-400" };
  if (h < 24) return { label: `${h}h ${m}m left`, color: "text-amber-400" };
  return { label: `${h}h left`, color: "text-zinc-400" };
}

/* ─── Status config ──────────────────────────────────────────────────────── */
const STATUS_BADGE: Record<string, string> = {
  claimed: "border-blue-500/30 text-blue-400",
  needs_review: "border-amber-500/30 text-amber-400",
  revisions_requested: "border-orange-500/30 text-orange-400",
  approved: "border-emerald-500/30 text-emerald-400",
  complete: "border-emerald-500/30 text-emerald-400",
  paid: "border-zinc-600 text-zinc-400",
};

function statusLabel(status: string) {
  if (status === "needs_review") return "In Review";
  return status.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

/* ─── Notification center ────────────────────────────────────────────────── */
type NotifType = "invite" | "revision" | "approved" | "paid";

interface Notif {
  id: string;
  type: NotifType;
  projectId: number;
  title: string;
  dismissable: boolean;
}

function NotifRow({
  notif,
  onDismiss,
}: {
  notif: Notif;
  onDismiss?: () => void;
}) {
  const cfg = {
    invite: {
      icon: <Mail className="w-3.5 h-3.5 text-blue-400 shrink-0" />,
      tag: "Invite",
      tagClass: "bg-blue-500/15 text-blue-400 border-blue-500/30",
      text: `New project invite: ${notif.title}`,
      action: <Link href="/invites"><Button size="sm" variant="outline" className="h-7 text-xs px-3 shrink-0">View Invites</Button></Link>,
    },
    revision: {
      icon: <AlertTriangle className="w-3.5 h-3.5 text-orange-400 shrink-0" />,
      tag: "Revision",
      tagClass: "bg-orange-500/15 text-orange-400 border-orange-500/30",
      text: `Revisions requested on ${notif.title}`,
      action: <Link href={`/projects/${notif.projectId}`}><Button size="sm" variant="outline" className="h-7 text-xs px-3 shrink-0">View Project</Button></Link>,
    },
    approved: {
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />,
      tag: "Approved",
      tagClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
      text: `${notif.title} has been approved`,
      action: <Link href={`/projects/${notif.projectId}`}><Button size="sm" variant="outline" className="h-7 text-xs px-3 shrink-0">View Project</Button></Link>,
    },
    paid: {
      icon: <DollarSign className="w-3.5 h-3.5 text-zinc-400 shrink-0" />,
      tag: "Payout",
      tagClass: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
      text: `Payout received for ${notif.title}`,
      action: null,
    },
  }[notif.type];

  return (
    <div className="flex items-center gap-3 px-4 py-3 border-b border-border last:border-b-0 group">
      {cfg.icon}
      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${cfg.tagClass} shrink-0`}>
        {cfg.tag}
      </span>
      <p className="text-sm text-foreground/90 flex-1 min-w-0 truncate">{cfg.text}</p>
      {cfg.action}
      {notif.dismissable && onDismiss && (
        <button
          onClick={onDismiss}
          className="w-6 h-6 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors shrink-0 opacity-0 group-hover:opacity-100"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

/* ─── Active project quick-link ──────────────────────────────────────────── */
function ActiveProjectRow({ project }: { project: any }) {
  const cd = useCountdown(project.status === "claimed" ? project.claimedAt : null);
  const heroImg = project.coverImage || project.referenceImages?.[0];

  return (
    <Link href={`/projects/${project.id}`}>
      <div className="flex items-center gap-4 px-5 py-4 hover:bg-secondary/40 transition-colors cursor-pointer border-b border-border last:border-b-0">
        <div className="w-10 h-10 rounded-lg overflow-hidden bg-zinc-800 shrink-0">
          {heroImg ? (
            <img src={heroImg} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-zinc-600">
              <Star className="w-4 h-4" />
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{project.title}</p>
          <div className="flex items-center gap-3 mt-0.5">
            {cd && (
              <span className={`text-[11px] flex items-center gap-1 ${cd.color}`}>
                <Clock className="w-3 h-3" />
                {cd.label}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Badge
            variant="outline"
            className={`text-[10px] font-medium uppercase tracking-wide ${STATUS_BADGE[project.status] ?? "border-border"}`}
          >
            {statusLabel(project.status)}
          </Badge>
          <span className="text-sm font-semibold">${project.price}</span>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </div>
      </div>
    </Link>
  );
}

/* ─── Overview ───────────────────────────────────────────────────────────── */
export function WorkerOverview() {
  const workerId = getWorkerId();
  const isSampleMode = useSampleMode();
  const [, forceRender] = useState(0);

  const { data: allProjects } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey(), refetchInterval: 15000 } },
  );

  const myProjects = useMemo(
    () => (allProjects ?? []).filter((p) => p.claimedBy === workerId),
    [allProjects, workerId],
  );

  const invites = myProjects.filter((p) => (p.status as string) === "invited");
  const activeStatuses = new Set(["claimed", "needs_review", "revisions_requested", "approved", "complete", "paid"]);
  const activeProjects = myProjects.filter((p) => activeStatuses.has(p.status));
  const inProgressProjects = myProjects.filter((p) =>
    ["claimed", "needs_review", "revisions_requested"].includes(p.status),
  );

  const pendingPayout = myProjects
    .filter((p) => p.status === "approved" || p.status === "complete")
    .reduce((sum, p) => sum + Number(p.price), 0);
  const totalPaid = myProjects
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + Number(p.price), 0);

  const dismissed = getDismissed();

  const notifications: Notif[] = [
    ...invites.map((p) => ({
      id: `invite:${p.id}`,
      type: "invite" as const,
      projectId: p.id,
      title: p.title,
      dismissable: false,
    })),
    ...myProjects
      .filter((p) => p.status === "revisions_requested")
      .map((p) => ({
        id: `revision:${p.id}`,
        type: "revision" as const,
        projectId: p.id,
        title: p.title,
        dismissable: false,
      })),
    ...myProjects
      .filter((p) => (p.status === "approved" || p.status === "complete") && !dismissed.has(`approved:${p.id}`))
      .map((p) => ({
        id: `approved:${p.id}`,
        type: "approved" as const,
        projectId: p.id,
        title: p.title,
        dismissable: true,
      })),
    ...myProjects
      .filter((p) => p.status === "paid" && !dismissed.has(`paid:${p.id}`))
      .map((p) => ({
        id: `paid:${p.id}`,
        type: "paid" as const,
        projectId: p.id,
        title: p.title,
        dismissable: true,
      })),
  ];

  const handleDismiss = (id: string) => {
    dismiss(id);
    forceRender((n) => n + 1);
  };

  const profile = getProfile();
  const workerName = profile?.name as string | undefined;

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        {workerName && (
          <p className="text-base text-muted-foreground mt-1">Welcome, {workerName}</p>
        )}
        {isSampleMode && (
          <p className="text-xs text-amber-400/80 mt-1 flex items-center gap-1.5">
            <FlaskConical className="w-3 h-3" />
            Sample test mode
          </p>
        )}
      </div>

      {/* ── Notification center ── */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <BellRing className="w-4 h-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">Notifications</h2>
          {notifications.length > 0 && (
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-foreground text-background text-[10px] font-bold">
              {notifications.length}
            </span>
          )}
        </div>
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {notifications.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              No new notifications
            </div>
          ) : (
            notifications.map((n) => (
              <NotifRow
                key={n.id}
                notif={n}
                onDismiss={n.dismissable ? () => handleDismiss(n.id) : undefined}
              />
            ))
          )}
        </div>
      </section>

      {/* ── Stats row ── */}
      <section className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-card px-5 py-4 flex flex-col gap-1">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium">Active Projects</p>
          <p className="text-3xl font-bold">{inProgressProjects.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card px-5 py-4 flex flex-col gap-1">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium">Pending Payout</p>
          <p className="text-3xl font-bold">${pendingPayout.toFixed(0)}</p>
          <Link href="/profile">
            <span className="text-[11px] text-blue-400 hover:text-blue-300 transition-colors cursor-pointer mt-1">
              Set up payments in profile →
            </span>
          </Link>
        </div>
        <div className="rounded-xl border border-border bg-card px-5 py-4 flex flex-col gap-1">
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium">Total Earned</p>
          <p className="text-3xl font-bold">${totalPaid.toFixed(0)}</p>
          <Link href="/profile">
            <span className="text-[11px] text-blue-400 hover:text-blue-300 transition-colors cursor-pointer mt-1">
              Set up payments in profile →
            </span>
          </Link>
        </div>
      </section>

      {/* ── Active projects quick links ── */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-foreground">Active Projects</h2>
          <Link href="/active-projects">
            <span className="text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer">
              View all →
            </span>
          </Link>
        </div>
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {activeProjects.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              No active projects. Accept a project invite to get started.
            </div>
          ) : (
            activeProjects.map((p) => <ActiveProjectRow key={p.id} project={p} />)
          )}
        </div>
      </section>

      {/* ── Invites CTA if any ── */}
      {invites.length > 0 && (
        <section className="rounded-xl border border-blue-500/30 bg-blue-500/5 px-6 py-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-300">
              {invites.length === 1
                ? "You have 1 pending project invite"
                : `You have ${invites.length} pending project invites`}
            </p>
            <p className="text-xs text-blue-400/70 mt-0.5">Review and accept to start the countdown</p>
          </div>
          <Link href="/invites">
            <Button size="sm" className="shrink-0 bg-blue-500 hover:bg-blue-400 text-white">
              View Invites
            </Button>
          </Link>
        </section>
      )}
    </div>
  );
}
