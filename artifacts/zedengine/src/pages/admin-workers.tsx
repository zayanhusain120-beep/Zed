import { useQueryClient } from "@tanstack/react-query";
import {
  useListWorkers,
  getListWorkersQueryKey,
  useUpdateWorkerSuspend,
} from "@workspace/api-client-react";
import { Users, Mail, CreditCard, ExternalLink, ShieldOff, ShieldCheck } from "lucide-react";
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

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AdminWorkers() {
  const queryClient = useQueryClient();
  const { data: workers, isLoading } = useListWorkers({
    query: { queryKey: getListWorkersQueryKey() },
  });

  const suspend = useUpdateWorkerSuspend({
    mutation: {
      onSuccess() {
        queryClient.invalidateQueries({ queryKey: getListWorkersQueryKey() });
      },
    },
  });

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">Workers</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Everyone who has registered with the platform.
        </p>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-card border border-border animate-pulse" />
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
          {workers.map((w) => (
            <div
              key={w.id}
              className={[
                "bg-card border rounded-lg px-5 py-4 flex items-start justify-between gap-4",
                w.suspended ? "border-destructive/40 opacity-60" : "border-border",
              ].join(" ")}
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="font-semibold text-foreground text-[15px] truncate">
                    {w.name}
                  </span>
                  {w.suspended && (
                    <Badge variant="destructive" className="text-xs shrink-0">
                      Suspended
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    {w.email}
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

                {w.accessCode && (
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-muted-foreground">Access code:</span>
                    <span
                      className="font-mono text-sm font-bold tracking-widest text-foreground/80 bg-secondary px-2 py-0.5 rounded select-all"
                      data-testid={`access-code-${w.id}`}
                    >
                      {w.accessCode}
                    </span>
                  </div>
                )}
              </div>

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
                  onClick={() =>
                    suspend.mutate({ id: w.id, data: { suspended: !w.suspended } })
                  }
                  data-testid={`button-suspend-${w.id}`}
                >
                  {w.suspended ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Unsuspend
                    </>
                  ) : (
                    <>
                      <ShieldOff className="w-3.5 h-3.5" />
                      Suspend
                    </>
                  )}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
