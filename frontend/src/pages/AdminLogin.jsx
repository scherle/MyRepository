import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, setAuthToken } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Disc3, Mail, ArrowRight, Zap } from "lucide-react";
import { toast } from "../components/ui/sonner";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [devLink, setDevLink] = useState(null);
  const [demoPassword, setDemoPassword] = useState("");
  const [demoLoading, setDemoLoading] = useState(false);
  const navigate = useNavigate();
  const { refresh } = useAuth();

  const submit = async (e) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      const { data } = await api.post("/auth/request-magic-link", { email });
      setSent(true);
      setDevLink(data.dev_link || null);
      if (data.dev_link) {
        toast.info("E-Mail-Versand noch nicht konfiguriert – nutze den Entwickler-Link.");
      } else {
        toast.success("Magic-Link versendet. Prüfe dein Postfach.");
      }
    } catch (err) {
      toast.error("Fehler: " + (err?.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  const demoLogin = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!demoPassword) {
      toast.error("Bitte Demo-Passwort eingeben");
      return;
    }
    setDemoLoading(true);
    try {
      const { data } = await api.post("/auth/demo-login", { password: demoPassword });
      setAuthToken(data.token);
      await refresh();
      toast.success("Demo-Login erfolgreich");
      navigate("/admin", { replace: true });
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Demo-Login fehlgeschlagen");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6 relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-black via-bg-secondary to-black" />
      <div
        className="absolute top-[-20%] left-[-10%] w-[60vw] h-[60vw] rounded-full blur-[140px] -z-10 opacity-40"
        style={{ background: "radial-gradient(circle, #FF107A 0%, transparent 70%)" }}
      />
      <div
        className="absolute bottom-[-20%] right-[-10%] w-[50vw] h-[50vw] rounded-full blur-[140px] -z-10 opacity-30"
        style={{ background: "radial-gradient(circle, #00F0FF 0%, transparent 70%)" }}
      />

      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center gap-2 mb-10 font-heading text-lg font-black">
          <Disc3 className="h-5 w-5 text-brand-primary" strokeWidth={2.5} />
          <span><span className="neon-text-primary">Party-</span>Pilot</span>
        </Link>

        <div className="glass rounded-3xl p-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-brand-secondary mb-3">
            Admin-Zugang
          </p>
          <h1 className="font-heading text-3xl font-black tracking-tight mb-2">
            Einloggen mit Magic-Link
          </h1>
          <p className="text-sm text-zinc-400 mb-8">
            Gib deine autorisierte E-Mail-Adresse ein. Wir senden dir einen
            einmaligen Login-Link.
          </p>

          {!sent && (
            <form onSubmit={submit} className="space-y-5" data-testid="magic-link-form">
              <div>
                <Label className="mb-2 block">E-Mail</Label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="du@bar.de"
                  data-testid="magic-link-email-input"
                />
              </div>
              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="w-full"
                data-testid="magic-link-submit-btn"
              >
                <Mail className="mr-2 h-4 w-4" strokeWidth={2.5} />
                {loading ? "Sende…" : "Magic-Link anfordern"}
              </Button>
            </form>
          )}

          {sent && (
            <div className="space-y-4" data-testid="magic-link-sent-panel">
              <div className="rounded-xl border border-brand-success/30 bg-brand-success/5 p-4">
                <p className="text-sm text-white font-medium">
                  {devLink ? "Entwickler-Modus" : "E-Mail versendet"}
                </p>
                <p className="text-xs text-zinc-400 mt-1">
                  {devLink
                    ? "Kein Resend-API-Key hinterlegt. Nutze den Link unten, um dich einzuloggen."
                    : "Prüfe dein Postfach – klicke den Link, um dich einzuloggen."}
                </p>
              </div>
              {devLink && (
                <a
                  href={devLink}
                  className="flex items-center justify-between gap-2 rounded-xl bg-black/50 border border-brand-secondary/40 p-4 hover:border-brand-secondary transition"
                  data-testid="dev-magic-link"
                >
                  <span className="text-xs text-brand-secondary truncate font-mono">
                    {devLink}
                  </span>
                  <ArrowRight className="h-4 w-4 text-brand-secondary shrink-0" />
                </a>
              )}
              <Button
                variant="ghost"
                onClick={() => { setSent(false); setDevLink(null); }}
                className="w-full"
                data-testid="magic-link-reset-btn"
              >
                Andere E-Mail verwenden
              </Button>
            </div>
          )}

          {!sent && (
            <>
              <div className="flex items-center gap-3 my-6">
                <div className="h-px flex-1 bg-white/10" />
                <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-zinc-500">oder</span>
                <div className="h-px flex-1 bg-white/10" />
              </div>
              <form onSubmit={demoLogin} className="space-y-3">
                <div>
                  <Label className="mb-2 block">Demo-Passwort</Label>
                  <Input
                    type="password"
                    value={demoPassword}
                    onChange={(e) => setDemoPassword(e.target.value)}
                    placeholder="Demo-Zugang gesichert"
                    autoComplete="current-password"
                    data-testid="demo-password-input"
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  size="lg"
                  disabled={demoLoading}
                  className="w-full"
                  data-testid="demo-login-btn"
                >
                  <Zap className="mr-2 h-4 w-4" strokeWidth={2.5} />
                  {demoLoading ? "Lade…" : "Demo-Login"}
                </Button>
              </form>
              <p className="mt-3 text-[11px] text-zinc-500 text-center">
                Mit dem Demo-Passwort kannst du das Admin-Dashboard sofort ausprobieren.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
