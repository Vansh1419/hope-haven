import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

const passwordSchema = z.object({
  password: z.string().min(8, "Use at least 8 characters for your new password."),
  confirmPassword: z.string(),
}).refine((values) => values.password === values.confirmPassword, {
  message: "Passwords don’t match.",
  path: ["confirmPassword"],
});

const ResetPassword = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { updatePassword, signOut } = useAuth();
  const [checkingLink, setCheckingLink] = useState(true);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [invalidLink, setInvalidLink] = useState(false);
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    let active = true;
    let receivedRecoveryEvent = false;
    const recoveryHash = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        receivedRecoveryEvent = true;
        setRecoveryReady(true);
        setInvalidLink(false);
        setCheckingLink(false);
      }
    });

    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      const canReset = Boolean(session && (recoveryHash || receivedRecoveryEvent));
      setRecoveryReady(canReset);
      setInvalidLink(!canReset);
      setCheckingLink(false);
    }).catch(() => {
      if (!active) return;
      setInvalidLink(true);
      setCheckingLink(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = passwordSchema.safeParse({ password, confirmPassword });
    if (!result.success) {
      toast({ title: "Check your new password", description: result.error.errors[0]?.message, variant: "destructive" });
      return;
    }

    setLoading(true);
    const { error } = await updatePassword(result.data.password);
    if (error) {
      toast({ title: "Password not updated", description: error.message, variant: "destructive" });
      setLoading(false);
      return;
    }

    toast({ title: "Password updated", description: "Sign in with your new password to open your account." });
    await signOut();
    navigate("/auth", { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background py-12 px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl text-center">Choose a new password</CardTitle>
          <CardDescription className="text-center">
            {checkingLink
              ? "Verifying your reset link…"
              : invalidLink
                ? "This reset link is invalid or has expired. Request a new one to continue."
                : "Set a password for your account, then sign in to continue."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {checkingLink ? (
            <p className="text-center text-sm text-muted-foreground" role="status">Verifying reset link…</p>
          ) : invalidLink || !recoveryReady ? (
            <Button asChild className="w-full">
              <Link to="/auth">Return to sign in</Link>
            </Button>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-new-password">Confirm new password</Label>
                <Input
                  id="confirm-new-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Updating password…" : "Save new password"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ResetPassword;