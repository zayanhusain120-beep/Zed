import { useListProjects, getListProjectsQueryKey, useClaimProject } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

export function WorkerDashboard() {
  const { data: availableProjects, isLoading } = useListProjects({ status: "available" });
  const queryClient = useQueryClient();
  const claimMutation = useClaimProject();
  const { toast } = useToast();

  const handleClaim = (e: React.MouseEvent, id: number) => {
    e.preventDefault();
    claimMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Project claimed" });
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        },
        onError: () => {
          toast({ title: "Failed to claim", variant: "destructive" });
        },
      },
    );
  };

  return (
    <div className="min-h-full">
      {/* Page header */}
      <div className="px-8 pt-10 pb-6 border-b border-border">
        <h1 className="text-2xl font-semibold tracking-tight">Available Projects</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {availableProjects?.length ?? 0} projects open for claiming
        </p>
      </div>

      <div className="p-8">
        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="space-y-3">
                <div className="aspect-[4/5] rounded-2xl bg-zinc-900 animate-pulse" />
                <div className="h-4 bg-zinc-800 rounded animate-pulse w-3/4" />
                <div className="h-3 bg-zinc-800 rounded animate-pulse w-1/2" />
              </div>
            ))}
          </div>
        ) : availableProjects?.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <p className="text-muted-foreground text-sm">No projects available right now.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {availableProjects?.map((project) => (
              <Link key={project.id} href={`/projects/${project.id}`}>
                <div
                  className="group cursor-pointer space-y-3"
                  data-testid={`link-project-${project.id}`}
                >
                  {/* Card image */}
                  <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-zinc-900 relative">
                    {project.coverImage ? (
                      <img
                        src={project.coverImage}
                        alt={project.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground/30">
                        <svg
                          className="w-12 h-12"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={1}
                        >
                          <rect x="3" y="3" width="18" height="18" rx="2" />
                          <circle cx="8.5" cy="8.5" r="1.5" />
                          <path d="M21 15l-5-5L5 21" />
                        </svg>
                      </div>
                    )}

                    {/* Quick claim overlay */}
                    <div className="absolute inset-x-3 bottom-3 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      <Button
                        size="sm"
                        className="w-full h-9 text-xs font-medium rounded-xl backdrop-blur-sm bg-white/90 text-black hover:bg-white shadow-lg"
                        onClick={(e) => handleClaim(e, project.id)}
                        disabled={claimMutation.isPending}
                        data-testid={`button-claim-${project.id}`}
                      >
                        Claim
                      </Button>
                    </div>
                  </div>

                  {/* Card text */}
                  <div className="space-y-1 px-0.5">
                    <p className="text-[13px] font-medium leading-snug text-foreground line-clamp-2">
                      {project.title}
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold text-foreground">${project.price}</span>
                      <span className="text-[11px] text-muted-foreground">
                        Due {new Date(project.deadline).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
