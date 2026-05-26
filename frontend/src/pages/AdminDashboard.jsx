import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import AdminShell, { useActiveGroup } from "../components/AdminShell";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "../components/ui/dialog";
import { Plus, Calendar, MapPin, Music2, BarChart3, Pencil, Clock, Sparkles, EyeOff, Eye, Copy, Star, Users, Ticket, MoreHorizontal, Download } from "lucide-react";
import { toast } from "../components/ui/sonner";

function toInputDT(d) {
  const date = d instanceof Date ? d : new Date(d);
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function AdminDashboard() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [showInactive, setShowInactive] = useState(false);

  const [activeGroupId] = useActiveGroup();

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (showInactive) params.inactive_only = true;
      if (activeGroupId) params.group_id = activeGroupId;
      const { data } = await api.get("/admin/events", { params });
      setEvents(data);
    } catch (e) {
      toast.error("Events konnten nicht geladen werden");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [showInactive, activeGroupId]);

  const deactivate = async (id) => {
    try {
      await api.post(`/admin/events/${id}/deactivate`);
      toast.success("Event deaktiviert");
      load();
    } catch (e) {
      toast.error("Fehler beim Deaktivieren");
    }
  };

  const activate = async (id) => {
    try {
      await api.post(`/admin/events/${id}/activate`);
      toast.success("Event aktiviert");
      load();
    } catch (e) {
      toast.error("Fehler beim Aktivieren");
    }
  };

  const duplicate = async (id) => {
    try {
      const { data } = await api.post(`/admin/events/${id}/duplicate`);
      toast.success(`„${data.title}" als Entwurf angelegt`);
      load();
    } catch (e) {
      toast.error("Duplizieren fehlgeschlagen");
    }
  };

  const [magicOpen, setMagicOpen] = useState(false);
  const [magicSuggestion, setMagicSuggestion] = useState(null);
  const [magicLoading, setMagicLoading] = useState(false);

  const openMagic = async () => {
    setMagicOpen(true);
    setMagicLoading(true);
    try {
      const { data } = await api.get("/admin/magic/preview");
      setMagicSuggestion(data);
    } catch (e) { /* ignore */ }
    finally { setMagicLoading(false); }
  };

  const rerollMagic = async () => {
    setMagicLoading(true);
    try {
      const { data } = await api.get("/admin/magic/preview");
      setMagicSuggestion(data);
    } catch (_) { /* ignore */ } finally { setMagicLoading(false); }
  };

  const createMagic = async () => {
    if (!magicSuggestion) return;
    setMagicLoading(true);
    try {
      const { data } = await api.post("/admin/magic/create", {
        genre: magicSuggestion.genre,
        itunes_term: magicSuggestion.itunes_term,
        location: magicSuggestion.location,
      });
      toast.success(`${data.title || "Magic Event"} angelegt mit ${data.song_count} Songs`);
      setMagicOpen(false);
      load();
    } catch (err) {
      toast.error("Magic Event fehlgeschlagen: " + (err?.response?.data?.detail || err.message));
    } finally {
      setMagicLoading(false);
    }
  };

  const reseed = async () => {
    // Open the new magic preview dialog instead of creating directly.
    openMagic();
  };

  return (
    <AdminShell active="events">
      <div className="flex items-center justify-between mb-10 flex-wrap gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-brand-secondary mb-2">
            Übersicht
          </p>
          <h1 className="font-heading text-4xl font-black tracking-tight">Deine Events</h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <SourceDownloadButton />
          <Button variant="secondary" onClick={reseed} data-testid="reseed-btn">
            <Sparkles className="h-4 w-4 mr-2" strokeWidth={2.5} />
            Magic Event anlegen
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button data-testid="new-event-btn">
                <Plus className="h-4 w-4 mr-2" strokeWidth={2.5} />
                Neues Event
              </Button>
            </DialogTrigger>
            <NewEventDialog
              onCreated={() => { setOpen(false); load(); }}
            />
          </Dialog>
        </div>
      </div>

      {loading ? (
        <div className="text-zinc-400">Lade Events…</div>
      ) : (
        <>
          <div className="flex items-center gap-2 mb-6" data-testid="event-filter">
            <button
              onClick={() => setShowInactive(false)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                !showInactive
                  ? "bg-brand-primary text-white shadow-[0_0_15px_rgba(255,16,122,0.5)]"
                  : "bg-white/5 text-zinc-400 hover:bg-white/10"
              }`}
              data-testid="filter-active"
            >
              Aktive Events
            </button>
            <button
              onClick={() => setShowInactive(true)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                showInactive
                  ? "bg-brand-primary text-white shadow-[0_0_15px_rgba(255,16,122,0.5)]"
                  : "bg-white/5 text-zinc-400 hover:bg-white/10"
              }`}
              data-testid="filter-inactive"
            >
              Nur inaktive
            </button>
          </div>
          {events.length === 0 ? (
            <EmptyState onCreate={() => setOpen(true)} showInactive={showInactive} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="events-grid">
              {events.map((e) => (
                <EventCard
                  key={e.id}
                  event={e}
                  onDeactivate={() => deactivate(e.id)}
                  onActivate={() => activate(e.id)}
                  onDuplicate={() => duplicate(e.id)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Magic Event preview dialog */}
      <Dialog open={magicOpen} onOpenChange={setMagicOpen}>
        <DialogContent data-testid="magic-dialog">
          <DialogHeader>
            <DialogTitle>Magic Event anlegen</DialogTitle>
            <DialogDescription>
              Wir würfeln dir ein Motto + Location aus und füllen das Event mit 30 thematisch passenden iTunes-Songs.
              Vor dem Anlegen kannst du beides nochmal neu würfeln.
            </DialogDescription>
          </DialogHeader>
          {magicSuggestion ? (
            <div className="space-y-3" data-testid="magic-preview">
              <div className="rounded-xl border border-brand-primary/20 bg-black/40 p-4">
                <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-brand-secondary mb-1">Motto</p>
                <p className="font-heading text-2xl font-bold">{magicSuggestion.genre}</p>
                <p className="text-xs text-zinc-500 mt-1">iTunes-Suchbegriff: <span className="text-zinc-300">{magicSuggestion.itunes_term}</span></p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/40 p-4">
                <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-brand-secondary mb-1">Location</p>
                <p className="text-lg font-semibold">{magicSuggestion.location}</p>
              </div>
            </div>
          ) : (
            <p className="text-zinc-500 text-sm">Lade Vorschlag…</p>
          )}
          <div className="flex justify-between gap-2 mt-2">
            <Button variant="ghost" onClick={rerollMagic} disabled={magicLoading} data-testid="magic-reroll-btn">
              <Sparkles className="h-4 w-4 mr-1" strokeWidth={2.5}/> Neu würfeln
            </Button>
            <Button onClick={createMagic} disabled={magicLoading || !magicSuggestion} data-testid="magic-create-btn">
              {magicLoading ? "Lege an…" : "Magic Event anlegen"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}

function NewEventDialog({ onCreated }) {
  const defaults = {
    title: "",
    genre: "",
    location: "",
    event_date: toInputDT(new Date(Date.now() + 86400000)),
    voting_end: toInputDT(new Date(Date.now() + 90000000)),
    voucher_threshold: 10,
  };
  const [form, setForm] = useState(defaults);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/admin/events", {
        title: form.title,
        genre: form.genre || null,
        location: form.location,
        event_date: new Date(form.event_date).toISOString(),
        voting_end: new Date(form.voting_end).toISOString(),
        voucher_threshold: Math.max(1, parseInt(form.voucher_threshold, 10) || 10),
      });
      toast.success("Event angelegt");
      onCreated();
    } catch (err) {
      toast.error("Anlegen fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogContent data-testid="new-event-dialog">
      <DialogHeader>
        <DialogTitle>Neues Event anlegen</DialogTitle>
        <DialogDescription>Titel, Location und Zeitraum festlegen.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4 mt-2">
        <div>
          <Label className="mb-2 block">Titel</Label>
          <Input required value={form.title} onChange={set("title")} placeholder="Neon Friday Night" data-testid="event-title-input"/>
        </div>
        <div>
          <Label className="mb-2 block">Musikrichtung</Label>
          <Input value={form.genre} onChange={set("genre")} placeholder="House · Techno · 80s Pop" data-testid="event-genre-input"/>
        </div>
        <div>
          <Label className="mb-2 block">Location</Label>
          <Input required value={form.location} onChange={set("location")} placeholder="Club Neon, Berlin" data-testid="event-location-input"/>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label className="mb-2 block">Event-Datum</Label>
            <Input required type="datetime-local" value={form.event_date} onChange={set("event_date")} data-testid="event-date-input"/>
          </div>
          <div>
            <Label className="mb-2 block">Voting-Ende</Label>
            <Input required type="datetime-local" value={form.voting_end} onChange={set("voting_end")} data-testid="event-voting-end-input"/>
          </div>
        </div>
        <div>
          <Label className="mb-2 block">Bewertungen für Gutschein</Label>
          <Input type="number" min="1" value={form.voucher_threshold} onChange={set("voucher_threshold")} data-testid="event-voucher-threshold-input"/>
          <p className="text-[11px] text-zinc-500 mt-1">Anzahl Songs, die ein Gast bewerten muss, um einen Gutschein zu erhalten.</p>
        </div>
        <Button type="submit" disabled={saving} size="lg" className="w-full" data-testid="event-create-submit-btn">
          {saving ? "Speichere…" : "Event anlegen"}
        </Button>
      </form>
    </DialogContent>
  );
}

function EventCard({ event, onDeactivate, onActivate, onDuplicate }) {
  const endsAt = new Date(event.voting_end);
  const now = new Date();
  const isLive = event.status === "active" && endsAt >= now;
  const inactive = event.active === false;
  const status = event.status || "draft";
  const statusBadge = inactive
    ? { label: "Deaktiviert", cls: "text-zinc-500 border-white/10 bg-white/5" }
    : status === "draft"
    ? { label: "● Entwurf", cls: "text-brand-secondary border-brand-secondary/30 bg-brand-secondary/5" }
    : status === "active" && endsAt >= now
    ? { label: "● Aktiv", cls: "text-brand-success border-brand-success/40 bg-brand-success/5" }
    : { label: "Beendet", cls: "text-zinc-500 border-white/10 bg-white/5" };
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border transition-colors group ${
        inactive
          ? "bg-bg-secondary/40 border-white/5 opacity-60"
          : "bg-bg-secondary border-white/5 hover:border-brand-primary/40"
      }`}
      data-testid="event-card"
    >
      <div className={`absolute inset-0 transition-opacity bg-gradient-to-br from-brand-primary/30 via-transparent to-brand-secondary/20 ${inactive ? "opacity-5" : "opacity-20 group-hover:opacity-30"}`} />
      <div className="relative p-6">
        <div className="flex items-center justify-between mb-4">
          <span className={`text-[10px] font-mono uppercase tracking-[0.25em] px-3 py-1 rounded-full border ${statusBadge.cls}`} data-testid="event-status-badge">
            {statusBadge.label}
          </span>
          {event.genre && (
            <span className="text-xs text-brand-secondary font-mono">{event.genre}</span>
          )}
        </div>
        <h3 className="font-heading text-2xl font-bold tracking-tight mb-3">{event.title}</h3>
        <div className="space-y-2 text-sm text-zinc-400">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-brand-primary" strokeWidth={2.5} />
            <span>{event.location}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-brand-primary" strokeWidth={2.5} />
            <span>{new Date(event.event_date).toLocaleString("de-DE")}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-brand-primary" strokeWidth={2.5} />
            <span>Voting bis {new Date(event.voting_end).toLocaleString("de-DE")}</span>
          </div>
          <div className="flex items-center gap-2">
            <Music2 className="h-4 w-4 text-brand-primary" strokeWidth={2.5} />
            <span>{event.songs?.length || 0} Song{event.songs?.length === 1 ? "" : "s"}</span>
          </div>
        </div>
        {/* Key Stats */}
        <div className="mt-4 grid grid-cols-3 gap-2" data-testid="event-key-stats">
          <Stat icon={<Star className="h-3.5 w-3.5" strokeWidth={2.5}/>} value={event.total_ratings} label="Bewertungen"/>
          <Stat icon={<Users className="h-3.5 w-3.5" strokeWidth={2.5}/>} value={event.unique_guests} label="Gäste"/>
          <Stat icon={<Ticket className="h-3.5 w-3.5" strokeWidth={2.5}/>} value={event.vouchers_count} label="Gutscheine"/>
        </div>
        <div className="mt-6 flex items-center gap-2 flex-wrap">
          <Link to={`/admin/events/${event.id}/analytics`}>
            <Button size="sm" data-testid="event-analytics-btn">
              <BarChart3 className="h-3 w-3 mr-1" strokeWidth={2.5} /> Auswertung
            </Button>
          </Link>
          <a href={`/e/${event.slug}`} target="_blank" rel="noreferrer">
            <Button size="sm" variant="ghost" data-testid="event-public-link-btn">
              Öffentlicher Link
            </Button>
          </a>
          <EventActionsMenu
            eventId={event.id}
            inactive={inactive}
            onDuplicate={onDuplicate}
            onActivate={onActivate}
            onDeactivate={onDeactivate}
          />
        </div>
      </div>
    </div>
  );
}

function Stat({ icon, value, label }) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.02] px-2 py-2 text-center">
      <div className="flex items-center justify-center gap-1 text-brand-primary">
        {icon}
        <span className="font-heading text-base font-black leading-none">{value ?? 0}</span>
      </div>
      <p className="text-[9px] uppercase tracking-[0.18em] text-zinc-500 mt-1 font-mono">{label}</p>
    </div>
  );
}

function EmptyState({ onCreate, showInactive }) {
  return (
    <div className="glass rounded-3xl p-16 text-center">
      <Music2 className="h-10 w-10 mx-auto text-brand-primary mb-4" strokeWidth={2.5} />
      <h3 className="font-heading text-xl font-bold mb-2">
        {showInactive ? "Keine Events vorhanden" : "Keine aktiven Events"}
      </h3>
      <p className="text-sm text-zinc-400 mb-6">
        {showInactive
          ? "Lege dein erstes Song-Voting an."
          : "Aktiviere deaktivierte Events, indem du den Filter umstellst, oder lege ein neues an."}
      </p>
      <Button onClick={onCreate} data-testid="empty-create-btn">
        <Plus className="h-4 w-4 mr-2" strokeWidth={2.5} /> Event anlegen
      </Button>
    </div>
  );
}


function EventActionsMenu({ eventId, inactive, onDuplicate, onActivate, onDeactivate }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const handler = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const escHandler = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", escHandler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", escHandler);
    };
  }, [open]);
  const close = () => setOpen(false);
  return (
    <div className="relative" ref={wrapRef}>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Weitere Aktionen"
        className="px-2"
        data-testid="event-actions-menu-btn"
      >
        <MoreHorizontal className="h-4 w-4" strokeWidth={2.5}/>
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 z-30 min-w-[200px] rounded-xl border border-white/10 bg-bg-secondary shadow-2xl shadow-black/60 backdrop-blur p-1"
          data-testid="event-actions-menu"
        >
          <Link
            to={`/admin/events/${eventId}`}
            role="menuitem"
            className="flex items-center gap-2 w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-white/5 text-white"
            onClick={close}
            data-testid="event-edit-menu-item"
          >
            <Pencil className="h-3.5 w-3.5 text-zinc-400" strokeWidth={2.5}/> Bearbeiten
          </Link>
          <button
            type="button"
            role="menuitem"
            className="flex items-center gap-2 w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-white/5 text-white"
            onClick={() => { close(); onDuplicate(); }}
            data-testid="event-duplicate-menu-item"
          >
            <Copy className="h-3.5 w-3.5 text-brand-secondary" strokeWidth={2.5}/> Duplizieren
          </button>
          <div className="my-1 border-t border-white/5"/>
          {inactive ? (
            <button
              type="button"
              role="menuitem"
              className="flex items-center gap-2 w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-white/5 text-brand-success"
              onClick={() => { close(); onActivate(); }}
              data-testid="event-activate-menu-item"
            >
              <Eye className="h-3.5 w-3.5" strokeWidth={2.5}/> Aktivieren
            </button>
          ) : (
            <button
              type="button"
              role="menuitem"
              className="flex items-center gap-2 w-full text-left px-3 py-2 text-sm rounded-lg hover:bg-white/5 text-zinc-300"
              onClick={() => { close(); onDeactivate(); }}
              data-testid="event-deactivate-menu-item"
            >
              <EyeOff className="h-3.5 w-3.5" strokeWidth={2.5}/> Deaktivieren
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function SourceDownloadButton() {
  const [loading, setLoading] = useState(false);
  const download = async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/export/source.tar.gz", { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      const stamp = new Date().toISOString().slice(0, 10);
      a.download = `party-pilot-source-${stamp}.tar.gz`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Source-Code wird heruntergeladen");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Download fehlgeschlagen");
    } finally {
      setLoading(false);
    }
  };
  return (
    <Button
      variant="ghost"
      onClick={download}
      disabled={loading}
      data-testid="download-source-btn"
      title="Den kompletten Source-Code als .tar.gz herunterladen (ohne node_modules / venv)"
    >
      <Download className="h-4 w-4 mr-2" strokeWidth={2.5}/>
      {loading ? "Packe…" : "Source-Code"}
    </Button>
  );
}

