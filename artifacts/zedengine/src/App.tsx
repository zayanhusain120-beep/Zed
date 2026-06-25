import { useEffect, useRef } from "react";
import { ClerkProvider, SignIn, SignUp, Show, useClerk, useAuth } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { Switch, Route, useLocation, Router as WouterRouter, Redirect } from 'wouter';
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import { useGetMe } from "@workspace/api-client-react";

import { LandingPage } from "@/pages/landing";
import { WorkerDashboard } from "@/pages/worker-dashboard";
import { WorkerProjectDetail } from "@/pages/worker-project-detail";
import { AdminDashboard } from "@/pages/admin-dashboard";
import { AdminProjectForm } from "@/pages/admin-project-form";
import { AdminProjectDetail } from "@/pages/admin-project-detail";

const queryClient = new QueryClient();

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || "/" : path;
}

if (!clerkPubKey) throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY');

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const unsub = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) qc.clear();
      prevUserIdRef.current = userId;
    });
    return unsub;
  }, [addListener, qc]);
  return null;
}

function SignInPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </div>
  );
}

function HomeRedirect() {
  const { isSignedIn, isLoaded } = useAuth();
  const { data: me, isLoading: meLoading } = useGetMe({
    query: { enabled: isLoaded && isSignedIn === true, queryKey: ['me'] }
  });

  if (!isLoaded || (isSignedIn && meLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse w-8 h-8 bg-primary" />
      </div>
    );
  }

  return (
    <>
      <Show when="signed-in">
        {me?.role === 'admin' ? <Redirect to="/admin" /> : <Redirect to="/dashboard" />}
      </Show>
      <Show when="signed-out">
        <LandingPage />
      </Show>
    </>
  );
}

function ProtectedRoute({ component: Component, allowedRole }: { component: any, allowedRole: 'admin' | 'worker' }) {
  const { isSignedIn, isLoaded } = useAuth();
  const { data: me, isLoading: meLoading } = useGetMe({
    query: { enabled: isLoaded && isSignedIn === true, queryKey: ['me'] }
  });

  if (!isLoaded || (isSignedIn && meLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse w-8 h-8 bg-primary" />
      </div>
    );
  }

  if (!isSignedIn) {
    return <Redirect to="/sign-in" />;
  }

  if (!me) {
    return <Redirect to="/sign-in" />;
  }

  if (me.role !== allowedRole) {
    return <Redirect to={me.role === 'admin' ? "/admin" : "/dashboard"} />;
  }

  return <Component />;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  variables: {
    colorPrimary: "hsl(var(--primary))",
    colorBackground: "hsl(var(--card))",
    colorForeground: "hsl(var(--foreground))",
    colorInputForeground: "hsl(var(--foreground))",
    colorInput: "hsl(var(--input))",
  },
};

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <Switch>
            <Route path="/" component={HomeRedirect} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />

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
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
