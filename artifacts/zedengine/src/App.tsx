import { useEffect, useState } from "react";
import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { setExtraHeadersGetter } from "@workspace/api-client-react";
import { WorkerLayout } from "@/components/worker-layout";
import { AdminLayout } from "@/components/admin-layout";

import { LandingPage } from "@/pages/landing";
import { PasscodePage } from "@/pages/passcode";
import { SignupPage } from "@/pages/signup";
import { WorkerOverview } from "@/pages/worker-overview";
import { WorkerInvitesPage } from "@/pages/worker-invites";
import { WorkerActiveProjectsPage } from "@/pages/worker-active-projects";
import { WorkerProjectDetail } from "@/pages/worker-project-detail";
import { AdminDashboard } from "@/pages/admin-dashboard";
import { AdminProjectForm } from "@/pages/admin-project-form";
import { AdminProjectDetail } from "@/pages/admin-project-detail";
import { AdminWorkers } from "@/pages/admin-workers";
import { AdminScreeningPage } from "@/pages/admin-screening";
import { AdminSampleProjectPage } from "@/pages/admin-sample-project";
import { AdminFileManagement } from "@/pages/admin-file-management";
import { AdminProjectTemplatePage } from "@/pages/admin-project-template";
import { AdminProjectsBoard } from "@/pages/admin-projects";
import { PublicProjectPage } from "@/pages/public-project";
import { WorkerProfilePage } from "@/pages/worker-profile";
import { RejectedPage } from "@/pages/rejected";

const queryClient = new QueryClient();
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function getStoredRole(): "worker" | "admin" | null {
  const v = localStorage.getItem("zedengine_role");
  if (v === "worker" || v === "admin") return v;
  return null;
}

function getStoredWorkerId(): string | null {
  return localStorage.getItem("zedengine_worker_id");
}

setExtraHeadersGetter((): Record<string, string> => {
  const role = getStoredRole();
  const headers: Record<string, string> = {};
  if (role) headers["X-Role"] = role;
  const workerId = getStoredWorkerId();
  if (workerId) headers["X-Worker-Id"] = workerId;
  return headers;
});

function ProtectedWorkerRoute({ children }: { children: React.ReactNode }) {
  const role = getStoredRole();
  if (!role) return <Redirect to="/access" />;
  if (role !== "worker") return <Redirect to="/admin" />;
  return <WorkerLayout>{children}</WorkerLayout>;
}

function ProtectedAdminRoute({ children }: { children: React.ReactNode }) {
  const role = getStoredRole();
  if (!role) return <Redirect to="/access" />;
  if (role !== "admin") return <Redirect to="/dashboard" />;
  return <AdminLayout>{children}</AdminLayout>;
}

function HomeRedirect() {
  const role = getStoredRole();
  if (role === "admin") return <Redirect to="/admin" />;
  if (role === "worker") return <Redirect to="/dashboard" />;
  return <LandingPage />;
}

function AppRoutes() {
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const handler = () => {
      queryClient.clear();
      forceUpdate((n) => n + 1);
    };
    window.addEventListener("zedengine_role_change", handler);
    return () => window.removeEventListener("zedengine_role_change", handler);
  }, []);

  return (
    <Switch>
      <Route path="/" component={HomeRedirect} />
      <Route path="/access" component={PasscodePage} />
      <Route path="/signup" component={SignupPage} />

      {/* Worker routes — all wrapped in sidebar layout */}
      <Route path="/dashboard">
        {() => (
          <ProtectedWorkerRoute>
            <WorkerOverview />
          </ProtectedWorkerRoute>
        )}
      </Route>
      <Route path="/invites">
        {() => (
          <ProtectedWorkerRoute>
            <WorkerInvitesPage />
          </ProtectedWorkerRoute>
        )}
      </Route>
      <Route path="/active-projects">
        {() => (
          <ProtectedWorkerRoute>
            <WorkerActiveProjectsPage />
          </ProtectedWorkerRoute>
        )}
      </Route>
      <Route path="/projects/:id">
        {() => (
          <ProtectedWorkerRoute>
            <WorkerProjectDetail />
          </ProtectedWorkerRoute>
        )}
      </Route>
      <Route path="/profile">
        {() => (
          <ProtectedWorkerRoute>
            <WorkerProfilePage />
          </ProtectedWorkerRoute>
        )}
      </Route>

      {/* Public project page — no auth required */}
      <Route path="/p/:id">
        {() => <PublicProjectPage />}
      </Route>

      {/* Admin routes — all wrapped in sidebar layout */}
      <Route path="/admin">
        {() => (
          <ProtectedAdminRoute>
            <AdminDashboard />
          </ProtectedAdminRoute>
        )}
      </Route>
      <Route path="/admin/projects">
        {() => (
          <ProtectedAdminRoute>
            <AdminProjectsBoard />
          </ProtectedAdminRoute>
        )}
      </Route>
      <Route path="/admin/projects/new">
        {() => (
          <ProtectedAdminRoute>
            <AdminProjectForm />
          </ProtectedAdminRoute>
        )}
      </Route>
      <Route path="/admin/projects/:id/edit">
        {() => (
          <ProtectedAdminRoute>
            <AdminProjectForm />
          </ProtectedAdminRoute>
        )}
      </Route>
      <Route path="/admin/projects/:id">
        {() => (
          <ProtectedAdminRoute>
            <AdminProjectDetail />
          </ProtectedAdminRoute>
        )}
      </Route>
      <Route path="/admin/catalog/:key/configure">
        {() => (
          <ProtectedAdminRoute>
            <AdminProjectTemplatePage />
          </ProtectedAdminRoute>
        )}
      </Route>

      <Route path="/admin/workers">
        {() => (
          <ProtectedAdminRoute>
            <AdminWorkers />
          </ProtectedAdminRoute>
        )}
      </Route>
      <Route path="/admin/screening">
        {() => (
          <ProtectedAdminRoute>
            <AdminScreeningPage />
          </ProtectedAdminRoute>
        )}
      </Route>
      <Route path="/admin/sample-project">
        {() => (
          <ProtectedAdminRoute>
            <AdminSampleProjectPage />
          </ProtectedAdminRoute>
        )}
      </Route>
      <Route path="/admin/file-management">
        {() => (
          <ProtectedAdminRoute>
            <AdminFileManagement />
          </ProtectedAdminRoute>
        )}
      </Route>

      <Route path="/rejected" component={RejectedPage} />

      <Route>
        <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
          <p className="text-sm text-muted-foreground">Page not found</p>
        </div>
      </Route>
    </Switch>
  );
}

function App() {
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <WouterRouter base={basePath}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AppRoutes />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </WouterRouter>
  );
}

export default App;
