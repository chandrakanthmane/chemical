import { createRootRoute, Outlet, useLocation } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";

function RootComponent() {
  const location = useLocation();
  if (location.pathname === "/login") {
    return <Outlet />;
  }
  return <AppLayout />;
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Page not found</h2>
        <a href="/" className="mt-6 inline-flex rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
          Go home
        </a>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});
