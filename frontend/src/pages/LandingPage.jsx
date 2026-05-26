import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { Disc3, ArrowRight, Music2, MapPin, Calendar, FolderKanban } from "lucide-react";
import Footer from "../components/Footer";

const HERO_IMAGE =
  "https://images.pexels.com/photos/7258865/pexels-photo-7258865.jpeg";

export default function LandingPage() {
  const [groups, setGroups] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedSlug = searchParams.get("g");

  // Load public groups
  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/public/groups");
        setGroups(data?.groups || []);
      } catch {
        /* silent */
      }
    })();
  }, []);

  // The "active" group: the URL's ?g, otherwise the default group, otherwise first.
  const activeGroup = useMemo(() => {
    if (!groups.length) return null;
    if (selectedSlug) return groups.find((g) => g.slug === selectedSlug) || null;
    return groups.find((g) => g.is_default) || groups[0] || null;
  }, [groups, selectedSlug]);

  // Load events filtered by active group; fallback: all public events
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const params = activeGroup ? { group: activeGroup.slug } : {};
        const { data } = await api.get("/public/events", { params });
        setEvents(data || []);
      } catch {
        setEvents([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [activeGroup]);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <img src={HERO_IMAGE} alt="Nightclub" className="w-full h-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-b from-black via-black/85 to-black" />
        <div className="grain-overlay" />
      </div>

      <header className="relative z-10">
        <div className="mx-auto max-w-7xl px-6 md:px-10 py-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-heading text-xl font-black tracking-tight" data-testid="brand-logo">
            <Disc3 className="h-6 w-6 text-brand-primary" strokeWidth={2.5} />
            <span>
              <span className="neon-text-primary">Party-</span>
              <span className="text-white">Pilot</span>
            </span>
          </Link>
        </div>
      </header>

      <section className="relative z-10 mx-auto max-w-7xl px-6 md:px-10 pt-14 md:pt-20 pb-20">
        <div className="max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.35em] text-brand-secondary mb-5">
            Live-Event · Song-Voting · Getränkegutschein
          </p>
          <h1 className="font-heading text-4xl sm:text-5xl lg:text-7xl font-black tracking-tighter leading-[1.05]">
            Die Nacht gehört<br />
            <span className="neon-text-primary">dem Sound</span>,<br />
            den <span className="neon-text-secondary">du wählst</span>.
          </h1>
          <p className="mt-8 text-lg text-zinc-300 max-w-xl leading-relaxed">
            Wähle dein Event, bewerte die Tracks des Abends mit Sternen<br className="hidden sm:block"/>
            und hol dir deinen Drink-Gutschein aufs Haus.
          </p>
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-7xl px-6 md:px-10 pb-32">
        <div className="flex items-baseline justify-between mb-6 flex-wrap gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-brand-secondary mb-2">
              Aktuelle Veranstaltungen
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-black tracking-tight">
              {activeGroup ? activeGroup.name : "Wähle dein Event"}
            </h2>
          </div>
        </div>

        {groups.length > 1 && (
          <div className="mb-8 flex flex-wrap gap-2" data-testid="group-tabs">
            {groups.map((g) => {
              const active = activeGroup?.slug === g.slug;
              return (
                <button
                  key={g.slug}
                  onClick={() => {
                    if (g.is_default) {
                      setSearchParams({}, { replace: true });
                    } else {
                      setSearchParams({ g: g.slug }, { replace: true });
                    }
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border transition-all ${
                    active
                      ? "bg-brand-primary/15 border-brand-primary/60 text-white shadow-[0_0_18px_rgba(255,16,122,0.35)]"
                      : "bg-white/[0.02] border-white/10 text-zinc-300 hover:text-white hover:border-white/30"
                  }`}
                  data-testid="group-tab"
                  data-group-slug={g.slug}
                >
                  <FolderKanban className="h-3.5 w-3.5 text-brand-secondary" strokeWidth={2.5}/>
                  {g.name}
                  <span className="text-[11px] font-mono text-zinc-500">{g.event_count}</span>
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <p className="text-zinc-500">Lade Events…</p>
        ) : events.length === 0 ? (
          <div className="glass rounded-3xl p-12 text-center" data-testid="public-events-empty">
            <Music2 className="h-8 w-8 mx-auto text-brand-primary mb-3" strokeWidth={2.5}/>
            <p className="text-zinc-400">
              {activeGroup ? `In „${activeGroup.name}" sind aktuell keine Events online.` : "Aktuell sind keine Events online."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" data-testid="public-events-list">
            {events.map((e) => (
              <PublicEventTile key={e.slug} event={e}/>
            ))}
          </div>
        )}
      </section>

      <Footer />
    </div>
  );
}

function PublicEventTile({ event }) {
  return (
    <Link
      to={`/e/${event.slug}`}
      className="group relative overflow-hidden rounded-2xl bg-bg-secondary border border-white/5 hover:border-brand-primary/50 transition-all p-6 block"
      data-testid="public-event-tile"
    >
      <div className="absolute inset-0 opacity-10 group-hover:opacity-25 transition-opacity bg-gradient-to-br from-brand-primary via-transparent to-brand-secondary" />
      <div className="relative">
        <div className="flex items-center justify-between mb-4">
          <span
            className={`text-[10px] font-mono uppercase tracking-[0.25em] px-3 py-1 rounded-full border ${
              event.voting_open
                ? "text-brand-success border-brand-success/40 bg-brand-success/5"
                : "text-zinc-500 border-white/10 bg-white/5"
            }`}
          >
            {event.voting_open ? "● LIVE VOTING" : "Voting beendet"}
          </span>
          {event.genre && <span className="text-xs text-brand-secondary font-mono">{event.genre}</span>}
        </div>
        <h3 className="font-heading text-2xl font-bold tracking-tight mb-3">{event.title}</h3>
        <div className="space-y-1.5 text-sm text-zinc-400">
          <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-brand-primary" strokeWidth={2.5}/>{event.location}</div>
          <div className="flex items-center gap-2"><Calendar className="h-4 w-4 text-brand-primary" strokeWidth={2.5}/>{new Date(event.event_date).toLocaleString("de-DE")}</div>
          <div className="flex items-center gap-2"><Music2 className="h-4 w-4 text-brand-primary" strokeWidth={2.5}/>{event.song_count} Songs</div>
        </div>
        <div className="mt-6 inline-flex items-center gap-2 text-brand-primary font-semibold text-sm group-hover:gap-3 transition-all">
          {event.voting_open ? "Jetzt abstimmen" : "Ergebnis ansehen"}
          <ArrowRight className="h-4 w-4" strokeWidth={2.5}/>
        </div>
      </div>
    </Link>
  );
}
