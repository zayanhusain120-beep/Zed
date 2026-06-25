import { useEffect, useState } from "react";
import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { setExtraHeadersGetter } from "@workspace/api-client-react";

import { LandingPage } from "@/pages/landing";
import { PasscodePage } from "@/pages/passcode";
import { WorkerDashboard } from "@/pages/worker-dashboard";
import { WorkerProjectDetail } from "@/pages/worker-project-detail";
import { AdminDashboard } from "@/pages/admin-dashboard";
import { AdminProjectForm } from "@/pages/admin-project-form";
import { AdminProjectDetail } from "@/pages/admin-project-detail";

const queryClient = new QueryClient();
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function getStoredRole(): "worker" | "admin" | null {
  const v = localStorage.getItem("zedengine_role");
  if (v === "worker" || v === "admin") return v;
  return null;
}

setExtraHeadersGetter(() => {
  const role = getStoredRole();
  return role ? { "X-Role": role } : {};
});

function ProtectedRoute({
  component: Component,
  allowedRole,
}: {
  component: React.ComponentType;
  allowedRole: "admin" | "worker";
}) {
  const role = getStoredRole();
  if (!role) return <Redirect to="/access" />;
  if (role !== allowedRole) {
    return <Redirect to={role === "admin" ? "/admin" : "/dashboard"} />;
  }
  return <Component />;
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

      <Route path="/dashboard">
        {() => <ProtectedRoute component={WorkerDashboard} allowedRole="worker" />}
      </Route>
      <Route path="/projects/:id">
        {() => <ProtectedRoute component={WorkerProjectDetail} allowedRole="worker" />}
      </Route>

      <Route path="/admin">
        {() => <ProtectedRoute component={AdminDashboard} allowedRole="admin" />}
      </Route>
      <Route path="/admin/projects/new">
        {() => <ProtectedRoute component={AdminProjectForm} allowedRole="admin" />}
      </Route>
      <Route path="/admin/projects/:id/edit">
        {() => <ProtectedRoute component={AdminProjectForm} allowedRole="admin" />}
      </Route>
      <Route path="/admin/projects/:id">
        {() => <ProtectedRoute component={AdminProjectDetail} allowedRole="admin" />}
      </Route>

      <Route>
        <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
          <h1 className="text-2xl font-mono uppercase tracking-tighter">404 NOT FOUND</h1>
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
