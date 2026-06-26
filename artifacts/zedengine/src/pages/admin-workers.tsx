import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListWorkers,
  getListWorkersQueryKey,
  useUpdateWorkerSuspend,
  useListProjects,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";
import {
  Users, Mail, CreditCard, ExternalLink, ShieldOff, ShieldCheck,
  ChevronDown, ChevronUp, DollarSign,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const PAYMENT_LABELS: Record<string, string> = {
  paypal: "PayPal",
  wise: "Wise",
  other: "Other",
};

const SOURCE_LABELS: Record<string, string> = {
  indeed: "Indeed",
  upwork: "Upwork",
  other: "Other",
};

const STATUS_LABEL: Record<string, string> = {
  available: "Available",
  claimed: "In Progress",
  needs_review: "Needs Review",
  revisions_requested: "Revisions",
  approved: "Approved",
  complete: "Complete",
  paid: "Paid",
};

const STATUS_DOT: Record<string, string> = {
  available: "bg-zinc-500",
  claimed: "bg-blue-400",
  needs_review: "bg-amber-400",
  revisions_requested: "bg-orange-400",
  approved: "bg-emerald-400",
  complete: "bg-emerald-400",
  paid: "bg-zinc-500",
};

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function fmtPrice(n: number) {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export function AdminWorkers() {
  const queryClient = useQueryClient();
  const { data: workers, isLoading: loadingWorkers } = useListWorkers({
    query: { queryKey: getListWorkersQueryKey() },
  });
  const { data: projects, isLoading: loadingProjects } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey({}) } },
  );

  const suspend = useUpdateWorkerSuspend({
    mutation: {
      onSuccess() {
        queryClient.invalidateQueries({ queryKey: getListWorkersQueryKey() });
      },
    },
  });

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const toggleExpanded = (id: string) =>
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const isLoading = loadingWorkers || loadingProjects;

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">Workers</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Everyone registered on the platform.
        </p>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-lg bg-card border border-border animate-pulse" />
          ))}
        </div>
      )}

      {!isLoading && workers?.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Users className="w-10 h-10 text-muted-foreground/40 mb-4" />
          <p className="text-muted-foreground text-sm">No workers have signed up yet.</p>
        </div>
      )}

      {!isLoading && workers && workers.length > 0 && (
        <div className="space-y-3">
          {workers.map((w) => {
            const workerProjects = (projects ?? []).filter(
              (p) => p.claimedBy === w.id,
            );
            const earnedProjects = workerProjects.filter(
              (p) => p.status === "approved" || p.status === "complete" || p.status === "paid",
            );
            const paidOutProjects = workerProjects.filter((p) => p.status === "paid");
            const pendingProjects = earnedProjects.filter((p) => p.status !== "paid");

            const totalEarned = earnedProjects.reduce((s, p) => s + (p.price ?? 0), 0);
            const totalPaid = paidOutProjects.reduce((s, p) => s + (p.price ?? 0), 0);
            const totalPending = pendingProjects.reduce((s, p) => s + (p.price ?? 0), 0);

            const isOpen = expanded[w.id];

            return (
              <div
                key={w.id}
                className={[
                  "bg-card border rounded-xl overflow-hidden",
                  w.suspended ? "border-destructive/40 opacity-60" : "border-border",
                ].join(" ")}
              >
                {/* Main row */}
                <div className="px-5 py-4 flex items-start gap-4">
                  <div className="min-w-0 flex-1 space-y-2">
                    {/* Name + badge */}
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="font-semibold text-foreground text-[15px] truncate">{w.name}</span>
                      {w.suspended && (
                        <Badge variant="destructive" className="text-xs shrink-0">Suspended</Badge>
                      )}
                    </div>

                    {/* Contact + payment + source */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5" />{w.email}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5" />
                        {PAYMENT_LABELS[w.paymentMethod] ?? w.paymentMethod}
                        {w.paymentHandle ? ` · ${w.paymentHandle}` : ""}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <ExternalLink className="w-3.5 h-3.5" />
                        Via {SOURCE_LABELS[w.source] ?? w.source}
                      </span>
                    </div>

                    {/* Access code */}
                    {w.accessCode && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Code:</span>
                        <span
                          className="font-mono text-sm font-bold tracking-widest text-foreground/80 bg-secondary px-2 py-0.5 rounded select-all"
                          data-testid={`access-code-${w.id}`}
                        >
                          {w.accessCode}
                        </span>
                      </div>
                    )}

                    {/* Earnings summary */}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <EarningsPill
                        label="Total Earned"
                        value={fmtPrice(totalEarned)}
                        color="text-foreground"
                      />
                      {totalPaid > 0 && (
                        <EarningsPill
                          label="Paid Out"
                          value={fmtPrice(totalPaid)}
                          color="text-emerald-400"
                        />
                      )}
                      {totalPending > 0 && (
                        <EarningsPill
                          label="Pending Payout"
                          value={fmtPrice(totalPending)}
                          color="text-amber-400"
                        />
                      )}
                    </div>
                  </div>

                  {/* Right column */}
                  <div className="shrink-0 flex flex-col items-end gap-3">
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Joined</p>
                      <p className="text-sm font-mono text-foreground/80">{fmt(w.createdAt)}</p>
                    </div>

                    <Button
                      size="sm"
                      variant={w.suspended ? "outline" : "destructive"}
                      className="gap-1.5"
                      disabled={suspend.isPending}
                      onClick={() => suspend.mutate({ id: w.id, data: { suspended: !w.suspended } })}
                      data-testid={`button-suspend-${w.id}`}
                    >
                      {w.suspended ? (
                        <><ShieldCheck className="w-3.5 h-3.5" />Unsuspend</>
                      ) : (
                        <><ShieldOff className="w-3.5 h-3.5" />Suspend</>
                      )}
                    </Button>

                    {workerProjects.length > 0 && (
                      <button
                        onClick={() => toggleExpanded(w.id)}
                        className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                        data-testid={`button-toggle-projects-${w.id}`}
                      >
                        {isOpen ? (
                          <><ChevronUp className="w-3.5 h-3.5" />Hide projects</>
                        ) : (
                          <><ChevronDown className="w-3.5 h-3.5" />{workerProjects.length} project{workerProjects.length !== 1 ? "s" : ""}</>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Project log table */}
                {isOpen && workerProjects.length > 0 && (
                  <div className="border-t border-border">
                    <table className="w-full text-[13px]">
                      <thead>
                        <tr className="border-b border-border bg-zinc-900/40">
                          <th className="text-left px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Project</th>
                          <th className="text-left px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Status</th>
                          <th className="text-right px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Payout</th>
                          <th className="text-right px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Paid</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {workerProjects.map((p) => {
                          const isPaid = p.status === "paid";
                          const isEarned = isPaid || p.status === "approved" || p.status === "complete";
                          return (
                            <tr key={p.id} className="hover:bg-zinc-900/30 transition-colors">
                              <td className="px-5 py-3 font-medium text-foreground/90 truncate max-w-[200px]">
                                {p.title}
                              </td>
                              <td className="px-3 py-3">
                                <span className="flex items-center gap-1.5">
                                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[p.status] ?? "bg-zinc-500"}`} />
                                  <span className="text-muted-foreground text-[12px]">
                                    {STATUS_LABEL[p.status] ?? p.status}
                                  </span>
                                </span>
                              </td>
                              <td className={`px-5 py-3 text-right font-mono font-semibold ${isEarned ? "text-foreground" : "text-muted-foreground"}`}>
                                {p.price != null ? fmtPrice(p.price) : "—"}
                              </td>
                              <td className="px-5 py-3 text-right">
                                {isPaid ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-400 text-[11px] font-semibold">
                                    <DollarSign className="w-3 h-3" />Paid
                                  </span>
                                ) : isEarned ? (
                                  <span className="text-amber-400/80 text-[11px] font-medium">Pending</span>
                                ) : (
                                  <span className="text-muted-foreground/40 text-[11px]">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      {earnedProjects.length > 0 && (
                        <tfoot>
                          <tr className="border-t border-border bg-zinc-900/20">
                            <td colSpan={2} className="px-5 py-2.5 text-[11px] font-semibold text-muted-foreground">
                              Totals
                            </td>
                            <td className="px-5 py-2.5 text-right font-mono font-bold text-foreground text-[13px]">
                              {fmtPrice(totalEarned)}
                            </td>
                            <td className="px-5 py-2.5 text-right">
                              <span className="text-[11px] font-semibold">
                                <span className="text-emerald-400">{fmtPrice(totalPaid)}</span>
                                {totalPending > 0 && (
                                  <span className="text-muted-foreground/60"> + {fmtPrice(totalPending)} pending</span>
                                )}
                              </span>
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function EarningsPill({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900/60 border border-border">
      <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">{label}</span>
      <span className={`text-[13px] font-bold font-mono ${color}`}>{value}</span>
    </div>
  );
}
