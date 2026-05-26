import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { api } from "../lib/api";
import { Button } from "../components/ui/button";
import { toast } from "../components/ui/sonner";
import { FolderKanban, ShieldCheck } from "lucide-react";

export default function InviteAccept() {
  const { token } = useParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get(`/admin/invites/${token}`);
        if (!cancelled) setInfo(data);
      } catch (e) {
        if (!cancelled) toast.error(e?.response?.data?.detail || "Einladung ungültig");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  const accept = async () => {
    if (!user) {
      navigate(`/admin/login?next=${encodeURIComponent(`/admin/invite/${token}`)}`);
      return;
    }
    setAccepting(true);
    try {
      const { data } = await api.post(`/admin/invites/${token}/accept`);
      toast.success(data.status === "active" ? "Du bist beigetreten" : "Antrag gestellt – Besitzer:in muss bestätigen");
      navigate("/admin/groups");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Beitritt fehlgeschlagen");
    } finally {
      setAccepting(false);
    }
  };

  if (loading || authLoading) {
    return <div className="min-h-screen flex items-center justify-center text-zinc-400">Lade Einladung…</div>;
  }
  if (!info) {
    return (
      <div className="min-h-screen flex items-center justify-center text-zinc-400 px-6 text-center">
        <div>
          <p className="mb-4">Diese Einladung ist ungültig oder abgelaufen.</p>
          <Link to="/admin/login" className="text-brand-secondary underline">Zum Login</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
      <div className="max-w-md w-full glass rounded-3xl p-8 text-center" data-testid="invite-accept-card">
        <FolderKanban className="h-10 w-10 mx-auto text-brand-primary mb-4" strokeWidth={2.5}/>
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-brand-secondary mb-2">Einladung</p>
        <h1 className="font-heading text-3xl font-black mb-2">{info.group_name}</h1>
        <p className="text-sm text-zinc-400 mb-6 inline-flex items-center gap-2 justify-center">
          <ShieldCheck className="h-4 w-4 text-brand-secondary" strokeWidth={2.5}/>
          Rolle: <span className="text-white font-semibold">{info.role === "co_organizer" ? "Co-Organisator" : "Read-only"}</span>
        </p>
        <Button onClick={accept} disabled={accepting} className="w-full" size="lg" data-testid="invite-accept-btn">
          {accepting ? "Trete bei…" : user ? "Beitreten" : "Einloggen & beitreten"}
        </Button>
        {!user && <p className="text-[11px] text-zinc-500 mt-3">Du wirst zum Login weitergeleitet.</p>}
      </div>
    </div>
  );
}
