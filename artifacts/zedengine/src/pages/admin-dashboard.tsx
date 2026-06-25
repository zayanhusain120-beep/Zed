import { useGetDashboardStats, getGetDashboardStatsQueryKey, useListProjects, getListProjectsQueryKey, useUpdateMyRole, getGetMeQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useClerk } from "@clerk/react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export function AdminDashboard() {
  const { signOut } = useClerk();
  const { data: stats, isLoading: isLoadingStats } = useGetDashboardStats({ query: { enabled: true, queryKey: getGetDashboardStatsQueryKey() } });
  const { data: projects, isLoading: isLoadingProjects } = useListProjects({});
  
  const roleMutation = useUpdateMyRole();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleSwitchToWorker = () => {
    roleMutation.mutate({ data: { role: 'worker' } }, {
      onSuccess: () => {
        toast({ title: "Switched to worker role." });
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        window.location.href = "/dashboard";
      }
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="px-8 py-6 border-b border-border flex justify-between items-center bg-card">
        <div className="flex items-center gap-3">
          <img src="/logo.svg" alt="ZedEngine Logo" className="w-8 h-8 filter invert" />
          <span className="font-mono text-xl font-bold tracking-tighter uppercase">ZedEngine</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-primary font-mono font-bold">ADMIN PORTAL</span>
          <Button variant="ghost" size="sm" onClick={handleSwitchToWorker} disabled={roleMutation.isPending} data-testid="button-switch-worker">Dev: Switch to Worker</Button>
          <Button variant="outline" size="sm" onClick={() => signOut({ redirectUrl: "/" })} data-testid="button-logout-admin">Logout</Button>
        </div>
      </header>

      <main className="flex-1 p-8 max-w-7xl mx-auto w-full space-y-12">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold font-mono uppercase tracking-tight">Overview</h1>
          <Button asChild data-testid="button-new-project">
            <Link href="/admin/projects/new">Create Project</Link>
          </Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard title="Total Value" value={stats?.totalValue ? `$${stats.totalValue}` : "$0"} isLoading={isLoadingStats} />
          <StatCard title="Total Projects" value={stats?.totalProjects ?? 0} isLoading={isLoadingStats} />
          <StatCard title="Available" value={stats?.availableProjects ?? 0} isLoading={isLoadingStats} />
          <StatCard title="Needs Review" value={stats?.submittedProjects ?? 0} isLoading={isLoadingStats} className="border-primary text-primary" />
        </div>

        <div>
          <h2 className="text-xl font-bold font-mono uppercase tracking-tight mb-6">All Projects</h2>
          <Card className="border-border bg-card overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Deadline</TableHead>
                  <TableHead>Worker</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingProjects ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8">Loading...</TableCell></TableRow>
                ) : projects?.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No projects found.</TableCell></TableRow>
                ) : (
                  projects?.map(project => (
                    <TableRow key={project.id} className="hover:bg-muted/50 cursor-pointer">
                      <TableCell className="font-medium">{project.title}</TableCell>
                      <TableCell><Badge variant="outline" className="font-mono text-[10px] uppercase">{project.status}</Badge></TableCell>
                      <TableCell className="font-mono">${project.price}</TableCell>
                      <TableCell>{new Date(project.deadline).toLocaleDateString()}</TableCell>
                      <TableCell className="text-muted-foreground">{project.claimedByName || '-'}</TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="ghost" size="sm" data-testid={`link-admin-project-${project.id}`}>
                          <Link href={`/admin/projects/${project.id}`}>Manage</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </div>
      </main>
    </div>
  );
}

function StatCard({ title, value, isLoading, className = "" }: { title: string, value: string | number, isLoading: boolean, className?: string }) {
  return (
    <Card className={`border-border bg-card ${className}`}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-mono text-muted-foreground uppercase">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-8 w-16 animate-pulse bg-muted rounded"></div>
        ) : (
          <p className="text-3xl font-bold font-mono">{value}</p>
        )}
      </CardContent>
    </Card>
  );
}
