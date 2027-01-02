import { brandingQueryOptions, faviconUrl } from "@/lib/branding";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { StoreProvider } from "@/lib/store";
import { Header } from "@/components/site/Header";
import { SmoothScroll } from "@/components/site/SmoothScroll";
import { CategoryNav } from "@/components/site/CategoryNav";
import { Footer, WhatsAppFab } from "@/components/site/Footer";
import { Toaster } from "@/components/ui/sonner";
import { productsQueryOptions } from "@/lib/products";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async ({ context }) => {
    const [branding] = await Promise.all([
      context.queryClient.ensureQueryData(brandingQueryOptions),
      context.queryClient.ensureQueryData(productsQueryOptions),
    ]);
    return { branding };
  },
  head: ({ loaderData }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "google-site-verification", content: "xeYbNJyRGA4qxw0iO1lp-mIWkLziEPhoHGn_Dp3qLqc" },
      { title: "Manoj Enterprises – Industrial Safety Equipment" },
      {
        name: "description",
        content: "Premium PPE, fire safety and industrial safety equipment across India.",
      },
      { property: "og:title", content: "Manoj Enterprises – Industrial Safety Equipment" },
      {
        property: "og:description",
        content: "Premium PPE, fire safety and industrial safety equipment across India.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Archivo:wght@300;400;500;600;700&display=swap",
      },
      { rel: "icon", href: faviconUrl(loaderData?.branding.favicon), type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const location = useLocation();
  const adminArea = location.pathname === "/auth" || location.pathname.startsWith("/admin");

  return (
    <QueryClientProvider client={queryClient}>
      <StoreProvider>
        {adminArea ? (
          <main>
            <Outlet />
          </main>
        ) : (
          <>
            <SmoothScroll page={location.href} />
            <Header />
            <div className="mx-auto flex max-w-[1600px] items-start">
              {location.pathname !== "/shop" && (
                <aside className="sticky top-20 hidden max-h-[calc(100dvh-5rem)] w-56 shrink-0 overflow-y-auto border-r border-border bg-card lg:block">
                  <CategoryNav />
                </aside>
              )}
              <div className="min-w-0 flex-1">
                <main>
                  <Outlet />
                </main>
                <Footer />
              </div>
            </div>
            <WhatsAppFab />
          </>
        )}
        <Toaster position="bottom-left" />
      </StoreProvider>
    </QueryClientProvider>
  );
}
