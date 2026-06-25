import { useState } from "react";
import { useListProjects, getListProjectsQueryKey, useClaimProject } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

function signOut() {
  localStorage.removeItem("zedengine_role");
  window.dispatchEvent(new Event("zedengine_role_change"));
}

export function WorkerDashboard() {
  const [activeTab, setActiveTab] = useState("available");
  const [, setLocation] = useLocation();

  const { data: availableProjects, isLoading: isLoadingAvailable } = useListProjects({ status: "available" });
  const { data: myProjects, isLoading: isLoadingMy } = useListProjects({ claimedBy: "worker" });

  const queryClient = useQueryClient();
  const claimMutation = useClaimProject();
  const { toast } = useToast();

  const handleClaim = (id: number) => {
    claimMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Project claimed successfully!" });
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          setActiveTab("my-projects");
        },
        onError: () => {
          toast({ title: "Failed to claim project", variant: "destructive" });
        },
      },
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="px-8 py-6 border-b border-border flex justify-between items-center bg-card">
        <div className="flex items-center gap-3">
          <img src="/logo.svg" alt="ZedEngine Logo" className="w-8 h-8" />
          <span className="font-mono text-xl font-bold tracking-tighter uppercase">ZedEngine</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground font-mono">WORKER PORTAL</span>
          <Button
            variant="outline"
            onClick={() => {
              signOut();
              setLocation("/");
            }}
            data-testid="button-logout"
          >
            Logout
          </Button>
        </div>
      </header>

      <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="mb-8 bg-card border border-border">
            <TabsTrigger value="available" data-testid="tab-available">Available Projects</TabsTrigger>
            <TabsTrigger value="my-projects" data-testid="tab-my-projects">My Projects</TabsTrigger>
          </TabsList>

          <TabsContent value="available" className="mt-0">
            {isLoadingAvailable ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="h-64 animate-pulse bg-muted" />
                ))}
              </div>
            ) : availableProjects?.length === 0 ? (
              <div className="text-center py-20 border border-dashed border-border rounded-lg text-muted-foreground">
                No available projects at the moment.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {availableProjects?.map((project) => (
                  <Card
                    key={project.id}
                    className="overflow-hidden flex flex-col border-border bg-card hover:border-primary/50 transition-colors"
                  >
                    {project.coverImage && (
                      <div className="h-48 w-full overflow-hidden bg-muted">
                        <img
                          src={project.coverImage}
                          alt={project.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <CardHeader>
                      <div className="flex justify-between items-start gap-4">
                        <CardTitle className="text-xl">{project.title}</CardTitle>
                        <Badge variant="secondary" className="font-mono text-lg px-2 py-1">
                          ${project.price}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1">
                      <p className="text-sm text-muted-foreground mb-2">
                        Due: {new Date(project.deadline).toLocaleDateString()}
                      </p>
                      <p className="text-sm line-clamp-2">{project.description}</p>
                    </CardContent>
                    <CardFooter className="flex gap-3 pt-4 border-t border-border">
                      <Button
                        asChild
                        variant="outline"
                        className="flex-1"
                        data-testid={`link-project-${project.id}`}
                      >
                        <Link href={`/projects/${project.id}`}>Details</Link>
                      </Button>
                      <Button
                        className="flex-1"
                        onClick={() => handleClaim(project.id)}
                        disabled={claimMutation.isPending}
                        data-testid={`button-claim-${project.id}`}
                      >
                        {claimMutation.isPending ? "Claiming..." : "Claim"}
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="my-projects" className="mt-0">
            {isLoadingMy ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2].map((i) => (
                  <Card key={i} className="h-64 animate-pulse bg-muted" />
                ))}
              </div>
            ) : myProjects?.length === 0 ? (
              <div className="text-center py-20 border border-dashed border-border rounded-lg text-muted-foreground">
                You haven't claimed any projects yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {myProjects?.map((project) => (
                  <Card
                    key={project.id}
                    className="overflow-hidden flex flex-col border-border bg-card hover:border-primary/50 transition-colors"
                  >
                    <CardHeader>
                      <div className="flex justify-between items-start gap-4">
                        <CardTitle className="text-xl">{project.title}</CardTitle>
                        <Badge className="font-mono uppercase">{project.status}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1">
                      <p className="text-sm text-muted-foreground mb-2">
                        Due: {new Date(project.deadline).toLocaleDateString()}
                      </p>
                      <p className="text-sm text-muted-foreground mb-4">Price: ${project.price}</p>
                    </CardContent>
                    <CardFooter className="pt-4 border-t border-border">
                      <Button asChild className="w-full" data-testid={`link-my-project-${project.id}`}>
                        <Link href={`/projects/${project.id}`}>Open Workspace</Link>
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
