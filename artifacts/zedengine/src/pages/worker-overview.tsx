import { useState, useMemo } from "react";
import { Link } from "wouter";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import {
  BellRing, Clock, ChevronRight, AlertTriangle, CheckCircle2,
  DollarSign, Mail, X, Star, FlaskConical, ArrowRight,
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

/* ─── Stage pipeline ─────────────────────────────────────────────────────── */
type Stage = { key: string; label: string };

const PIPELINE: Stage[] = [
  { key: "in_progress", label: "In Progress" },
  { key: "in_review",   label: "In Review" },
  { key: "approved",    label: "Approved" },
  { key: "paid",        label: "Paid" },
];

function statusToStageIndex(status: string): number {
  if (status === "claimed")               return 0;
  if (status === "needs_review")          return 1;
  if (status === "revisions_requested")   return 1; // still in review stage
  if (status === "approved" || status === "complete") return 2;
  if (status === "paid")                  return 3;
  return 0;
}

function statusLabel(status: string): string {
  switch (status) {
    case "claimed":              return "In Progress";
    case "needs_review":         return "In Review";
    case "revisions_requested":  return "Revisions";
    case "approved":             return "Approved";
    case "complete":             return "Complete";
    case "paid":                 return "Paid";
    default: return status.replace(/_/g, " ");
  }
}

function StagePipeline({ status }: { status: string }) {
  const current = statusToStageIndex(status);
  const isRevisions = status === "revisions_requested";

  return (
    <div className="flex items-center gap-0 mt-2.5">
      {PIPELINE.map((stage, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <div key={stage.key} className="flex items-center gap-0 flex-1 min-w-0">
            {/* Connector line before */}
            {i > 0 && (
              <div className={`h-[2px] flex-1 transition-colors ${done || active ? "bg-foreground/40" : "bg-zinc-800"}`} />
            )}
            {/* Dot */}
            <div className="flex flex-col items-center shrink-0">
              <div className={`w-2 h-2 rounded-full border transition-all ${
                active && isRevisions
                  ? "bg-orange-400 border-orange-400 ring-2 ring-orange-400/30"
                  : active
                  ? "bg-foreground border-foreground ring-2 ring-foreground/20"
                  : done
                  ? "bg-foreground/60 border-foreground/60"
                  : "bg-transparent border-zinc-700"
              }`} />
            </div>
            {/* Connector line after */}
            {i < PIPELINE.length - 1 && (
              <div className={`h-[2px] flex-1 transition-colors ${done ? "bg-foreground/40" : "bg-zinc-800"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function StagePipelineLabels({ status }: { status: string }) {
  const current = statusToStageIndex(status);
  const isRevisions = status === "revisions_requested";
  return (
    <div className="flex mt-1">
      {PIPELINE.map((stage, i) => {
        const active = i === current;
        return (
          <div key={stage.key} className="flex-1 flex justify-center">
            <span className={`text-[9px] font-medium tracking-wide transition-colors truncate ${
              active && isRevisions
                ? "text-orange-400"
                : active
                ? "text-foreground/90"
                : i < current
                ? "text-foreground/40"
                : "text-zinc-700"
            }`}>
              {active && isRevisions ? "Revisions" : stage.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Notification center types ──────────────────────────────────────────── */
type NotifType = "invite" | "revision" | "approved" | "paid";

interface Notif {
  id: string;
  type: NotifType;
  projectId: number;
  title: string;
  dismissable: boolean;
}

function NotifRow({ notif, onDismiss }: { notif: Notif; onDismiss?: () => void }) {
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
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-foreground/60 shrink-0" />,
      tag: "Approved",
      tagClass: "bg-zinc-700/40 text-foreground/70 border-zinc-600/40",
      text: `${notif.title} has been approved`,
      action: <Link href={`/projects/${notif.projectId}`}><Button size="sm" variant="outline" className="h-7 text-xs px-3 shrink-0">View Project</Button></Link>,
    },
    paid: {
      icon: <DollarSign className="w-3.5 h-3.5 text-foreground/60 shrink-0" />,
      tag: "Payout",
      tagClass: "bg-zinc-700/40 text-foreground/70 border-zinc-600/40",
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

/* ─── Active project row (overview) ─────────────────────────────────────── */
function ActiveProjectRow({ project }: { project: any }) {
  const cd = useCountdown(
    ["claimed", "needs_review", "revisions_requested"].includes(project.status)
      ? project.claimedAt
      : null,
  );
  const heroImg = project.coverImage || project.referenceImages?.[0];

  return (
    <Link href={`/projects/${project.id}`}>
      <div className="flex items-stretch gap-0 hover:bg-secondary/30 transition-colors cursor-pointer border-b border-border last:border-b-0 group">
        {/* Hero image */}
        <div className="w-[88px] shrink-0 bg-zinc-900 overflow-hidden">
          {heroImg ? (
            <img src={heroImg} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-zinc-700">
              <Star className="w-5 h-5" />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 px-5 py-4">
          <div className="flex items-start justify-between gap-3 mb-0.5">
            <p className="text-[15px] font-semibold text-foreground leading-tight truncate">{project.title}</p>
            <div className="flex items-center gap-2.5 shrink-0">
              {cd && (
                <span className={`text-[11px] font-medium flex items-center gap-1 ${cd.color}`}>
                  <Clock className="w-3 h-3" />
                  {cd.label}
                </span>
              )}
              <span className="text-sm font-semibold text-foreground">${Number(project.price).toFixed(0)}</span>
              <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground mb-2">{statusLabel(project.status)}</p>
          <StagePipeline status={project.status} />
          <StagePipelineLabels status={project.status} />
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
  const isPaymentSetUp = !!(
    profile?.paymentMethod &&
    profile?.paymentHandle?.trim() &&
    localStorage.getItem("zedengine_payment_setup_v2") === "done"
  );

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        {workerName && (
          <p className="text-base text-muted-foreground mt-1">Welcome, {workerName}</p>
        )}
        {isSampleMode && (
          <p className="text-xs text-amber-400/80 mt-2 flex items-center gap-1.5">
            <FlaskConical className="w-3 h-3" />
            Sample test mode
          </p>
        )}
      </div>

      {/* ── 1. Active Projects ── */}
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
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">
              No active projects. Accept a project invite to get started.
            </div>
          ) : (
            activeProjects.map((p) => <ActiveProjectRow key={p.id} project={p} />)
          )}
        </div>
      </section>

      {/* ── 2. Stats ── */}
      <section className="space-y-3">
        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-xl border border-border bg-card px-5 py-4 flex flex-col gap-1">
            <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium">In Progress</p>
            <p className="text-3xl font-bold text-foreground">{inProgressProjects.length}</p>
          </div>
          <div className="rounded-xl border border-border bg-card px-5 py-4 flex flex-col gap-1">
            <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium">Pending Payout</p>
            <p className="text-3xl font-bold text-foreground">${pendingPayout.toFixed(0)}</p>
          </div>
          <div className="rounded-xl border border-border bg-card px-5 py-4 flex flex-col gap-1">
            <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium">Total Earned</p>
            <p className="text-3xl font-bold text-foreground">${totalPaid.toFixed(0)}</p>
          </div>
        </div>

        {/* Single payment setup CTA */}
        {!isPaymentSetUp && (
          <Link href="/profile">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-700/50 bg-zinc-900/60 px-5 py-3.5 hover:bg-zinc-800/60 hover:border-zinc-600/60 transition-colors cursor-pointer">
              <div>
                <p className="text-sm font-medium text-foreground">Set up your payment details</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Tell us how you'd like to receive your payouts — PayPal, Wise, or request another platform
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </div>
          </Link>
        )}
      </section>

      {/* ── 3. Invites CTA ── */}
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

      {/* ── 4. Notifications (bottom) ── */}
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
    </div>
  );
}
