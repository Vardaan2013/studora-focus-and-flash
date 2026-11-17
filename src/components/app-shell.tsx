import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  BookOpenText,
  BrainCircuit,
  CalendarDays,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Timer,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { profileQuery, userQuery } from "@/lib/queries";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Logo } from "./logo";

const NAV = [
  { to: "/dashboard", label: "My Dashboard", icon: LayoutDashboard },
  { to: "/quiz", label: "AI Quiz Generator", icon: BrainCircuit },
  { to: "/flashcards", label: "Smart Flashcards", icon: Layers },
  { to: "/planner", label: "Study Planner", icon: CalendarDays },
  { to: "/notes", label: "AI Notes Assistant", icon: BookOpenText },
  { to: "/analytics", label: "Performance Analytics", icon: BarChart3 },
  { to: "/focus", label: "Focus Room", icon: Timer },
] as const;

function NavList({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          onClick={onNavigate}
          className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          activeProps={{
            className:
              "!bg-sidebar-accent !text-sidebar-accent-foreground shadow-[inset_3px_0_0_var(--sidebar-primary)]",
          }}
        >
          <Icon className="size-[18px] shrink-0 text-navy-muted transition-colors group-hover:text-sidebar-primary group-data-[status=active]:text-sidebar-primary" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

function SidebarInner({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: user } = useQuery(userQuery);
  const { data: profile } = useQuery(profileQuery);
  const name = profile?.display_name || user?.email?.split("@")[0] || "Student";

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-gradient-navy px-4 py-6">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-glow opacity-60" />
      <Link to="/dashboard" onClick={onNavigate} className="relative mb-8 px-2">
        <Logo light />
      </Link>
      <div className="relative flex-1 overflow-y-auto">
        <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.2em] text-navy-muted/70">Workspace</p>
        <NavList onNavigate={onNavigate} />
      </div>
      <div className="relative mt-6 rounded-2xl border border-sidebar-border bg-sidebar-accent/60 p-3">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-full bg-gradient-electric font-display text-sm font-bold text-electric-foreground">
            {name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-sidebar-accent-foreground">{name}</p>
            <p className="truncate text-xs text-navy-muted">{user?.email}</p>
          </div>
          <button
            onClick={signOut}
            aria-label="Sign out"
            className="rounded-lg p-2 text-navy-muted transition-colors hover:bg-sidebar-border hover:text-sidebar-accent-foreground"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 lg:block">
        <SidebarInner />
      </aside>
      <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-background/85 px-4 py-3 backdrop-blur lg:hidden">
        <Link to="/dashboard">
          <Logo />
        </Link>
        <Button variant="outline" size="icon" onClick={() => setOpen(true)} aria-label="Open menu">
          <Menu />
        </Button>
      </header>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 border-0 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarInner onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <main className="lg:pl-72">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
