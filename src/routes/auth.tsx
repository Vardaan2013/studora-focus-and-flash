import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Logo } from "@/components/logo";
import { OAuthButtons } from "@/components/oauth-buttons";
import heroImg from "@/assets/studora-hero.jpg";

const REDIRECT_KEY = "studora:redirect";

function safePath(p: string | undefined | null) {
  return p && p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/auth") ? p : "/dashboard";
}

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { redirect?: string | undefined } => ({
    redirect: typeof s["redirect"] === "string" ? s["redirect"] : undefined,
  }),
  beforeLoad: async ({ search }) => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      const stored = sessionStorage.getItem(REDIRECT_KEY);
      sessionStorage.removeItem(REDIRECT_KEY);
      throw redirect({ href: safePath(search.redirect ?? stored) });
    }
  },
  head: () => ({
    meta: [
      { title: "Sign in — STUDORA" },
      { name: "description", content: "Sign in or create your free STUDORA account to start studying smarter." },
      { property: "og:title", content: "Sign in — STUDORA" },
      { property: "og:description", content: "Sign in or create your free STUDORA account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const target = safePath(search.redirect);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");

  function rememberTarget() {
    sessionStorage.setItem(REDIRECT_KEY, target);
  }

  async function onSignIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    navigate({ href: target, replace: true });
  }

  async function onSignUp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth`,
        data: { display_name: name.trim() || undefined },
      },
    });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    if (data.session) return navigate({ href: target, replace: true });
    rememberTarget();
    toast.success("Check your email to confirm your account, then sign in.");
    setMode("signin");
  }

  async function onForgot(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    toast.success("If that email has an account, a reset link is on its way.");
    setMode("signin");
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-navy lg:block">
        <div className="absolute inset-0 bg-grid opacity-60" />
        <img src={heroImg} alt="" width={1536} height={1024} className="absolute inset-0 h-full w-full object-cover opacity-70 mix-blend-screen" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo light />
          <div>
            <h2 className="max-w-md text-4xl font-bold text-navy-foreground">
              One place for every <span className="text-gradient-electric">study session</span>.
            </h2>
            <p className="mt-4 max-w-md text-navy-muted">
              Quizzes, flashcards, notes, timetables and focus — all working together.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          {mode === "forgot" ? (
            <form onSubmit={onForgot} className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold">Reset your password</h1>
                <p className="mt-1 text-sm text-muted-foreground">We'll email you a link to set a new one.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="femail">Email</Label>
                <Input id="femail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <Button type="submit" variant="electric" className="h-11 w-full" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />} Send reset link
              </Button>
              <Button type="button" variant="link" className="w-full" onClick={() => setMode("signin")}>
                Back to sign in
              </Button>
            </form>
          ) : (
            <>
              <h1 className="text-2xl font-bold">Welcome to STUDORA</h1>
              <p className="mt-1 mb-6 text-sm text-muted-foreground">Sign in or create your free account.</p>
              <OAuthButtons
                onSignedIn={() => navigate({ href: target, replace: true })}
              />
              <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
                <span className="h-px flex-1 bg-border" /> or with email <span className="h-px flex-1 bg-border" />
              </div>
              <Tabs value={mode} onValueChange={(v) => setMode(v as "signin" | "signup")}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="signin">Sign in</TabsTrigger>
                  <TabsTrigger value="signup">Create account</TabsTrigger>
                </TabsList>
                <TabsContent value="signin">
                  <form onSubmit={onSignIn} className="mt-4 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="password">Password</Label>
                        <button type="button" onClick={() => setMode("forgot")} className="text-xs font-semibold text-electric hover:underline">
                          Forgot password?
                        </button>
                      </div>
                      <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
                    </div>
                    <Button type="submit" variant="electric" className="h-11 w-full" disabled={loading}>
                      {loading && <Loader2 className="animate-spin" />} Sign in
                    </Button>
                  </form>
                </TabsContent>
                <TabsContent value="signup">
                  <form onSubmit={onSignUp} className="mt-4 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Your name</Label>
                      <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Aarav" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="semail">Email</Label>
                      <Input id="semail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="spassword">Password</Label>
                      <Input id="spassword" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
                    </div>
                    <Button type="submit" variant="electric" className="h-11 w-full" disabled={loading}>
                      {loading && <Loader2 className="animate-spin" />} Create account
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
