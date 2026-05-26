import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../lib/api";
import AdminShell from "../components/AdminShell";
import AnalyticsContent from "../components/AnalyticsContent";
import { ArrowLeft } from "lucide-react";

export default function AdminAnalytics() {
  const { id } = useParams();
  const [title, setTitle] = useState("Auswertung");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get(`/admin/events/${id}/analytics`);
        if (!cancelled) setTitle(data.event_title);
      } catch (_) { /* silent */ }
    })();
    return () => { cancelled = true; };
  }, [id]);

  return (
    <AdminShell active="events">
      <Link to={`/admin/events/${id}`} className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white mb-6" data-testid="back-to-event">
        <ArrowLeft className="h-4 w-4"/> Zurück zum Event
      </Link>
      <div className="mb-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-brand-secondary mb-2">Auswertung · Live</p>
        <h1 className="font-heading text-4xl font-black tracking-tight">{title}</h1>
      </div>
      <AnalyticsContent eventId={id}/>
    </AdminShell>
  );
}
