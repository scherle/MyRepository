import React, { useEffect, useState, useRef, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../lib/api";
import { toast } from "../components/ui/sonner";
import { Disc3, ArrowLeft, Sparkles, Users, ChevronLeft, ChevronRight, RefreshCw, EyeOff } from "lucide-react";
import { Button } from "../components/ui/button";

const FACT_INTERVAL_MS = 30_000;
const TOP_REFRESH_MS = 8_000;
const LIVE_REFRESH_MS = 12_000;

export default function StagePage() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [ranking, setRanking] = useState([]);
  const [activeCount, setActiveCount] = useState(0);
  const [factsBySong, setFactsBySong] = useState({});
  const [factIdx, setFactIdx] = useState(0);
  const [factProgress, setFactProgress] = useState(0); // 0..1
  const [now, setNow] = useState(Date.now());
  // Reverse chart: which rank is currently shown as "now playing"
  // 0 = #1 (top), 1 = #2, etc. Increase to count down the chart.
  const [revealRank, setRevealRank] = useState(() => {
    const saved = parseInt(localStorage.getItem("stage_reveal_rank") || "0", 10);
    return isNaN(saved) ? 0 : saved;
  });
  const [hideUpcoming, setHideUpcoming] = useState(() => localStorage.getItem("stage_hide_upcoming") !== "0");
  const factsLoadingRef = useRef(new Set());

  useEffect(() => { localStorage.setItem("stage_reveal_rank", String(revealRank)); }, [revealRank]);
  useEffect(() => { localStorage.setItem("stage_hide_upcoming", hideUpcoming ? "1" : "0"); }, [hideUpcoming]);

  // load event basics
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get(`/admin/events/${id}`);
        if (!cancelled) setEvent(data);
      } catch (_) { toast.error("Event nicht gefunden"); }
    })();
    return () => { cancelled = true; };
  }, [id]);

  // live ranking + active count
  useEffect(() => {
    if (!event) return undefined;
    const tickRanking = async () => {
      try {
        const { data } = await api.get(`/admin/events/${id}/analytics`);
        setRanking(data?.ranking || []);
      } catch (_) { /* silent */ }
    };
    const tickLive = async () => {
      try {
        const { data } = await api.get(`/admin/events/${id}/live`);
        setActiveCount((data || []).length);
      } catch (_) { /* silent */ }
    };
    tickRanking(); tickLive();
    const r = setInterval(tickRanking, TOP_REFRESH_MS);
    const l = setInterval(tickLive, LIVE_REFRESH_MS);
    return () => { clearInterval(r); clearInterval(l); };
  }, [id, event]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // The "spotlight" song = ranking[revealRank], counting downwards from top
  const spotlight = ranking[revealRank];
  const upcoming = hideUpcoming ? [] : ranking.slice(revealRank + 1, revealRank + 6);

  const loadFacts = useCallback(async (sid) => {
    if (factsBySong[sid] || factsLoadingRef.current.has(sid)) return;
    factsLoadingRef.current.add(sid);
    try {
      const { data } = await api.get(`/admin/songs/${sid}/facts`);
      const items = (data?.facts || []).map((f) => typeof f === "string" ? { text: f, approved: true } : f).filter((f) => f.approved);
      setFactsBySong((prev) => ({ ...prev, [sid]: items }));
    } catch (_) {
      setFactsBySong((prev) => ({ ...prev, [sid]: [] }));
    } finally {
      factsLoadingRef.current.delete(sid);
    }
  }, [factsBySong]);

  useEffect(() => {
    if (spotlight?.id) loadFacts(spotlight.id);
  }, [spotlight?.id, loadFacts]);

  // rotate fact every FACT_INTERVAL_MS, with progress bar tick
  useEffect(() => {
    setFactIdx(0); setFactProgress(0);
    if (!spotlight) return undefined;
    const facts = factsBySong[spotlight.id] || [];
    if (facts.length <= 1) return undefined;
    const start = Date.now();
    const tick = setInterval(() => {
      const elapsed = (Date.now() - start) % FACT_INTERVAL_MS;
      setFactProgress(elapsed / FACT_INTERVAL_MS);
      const cycle = Math.floor((Date.now() - start) / FACT_INTERVAL_MS);
      setFactIdx(cycle % facts.length);
    }, 200);
    return () => clearInterval(tick);
  }, [spotlight?.id, factsBySong]);

  const regenerate = async () => {
    if (!spotlight) return;
    try {
      const { data } = await api.post(`/admin/songs/${spotlight.id}/facts/regenerate`);
      const items = (data?.facts || []).map((f) => typeof f === "string" ? { text: f, approved: true } : f).filter((f) => f.approved);
      setFactsBySong((prev) => ({ ...prev, [spotlight.id]: items }));
      setFactIdx(0); setFactProgress(0);
      toast.success("Fakten neu generiert");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Regeneration fehlgeschlagen");
    }
  };

  const facts = spotlight ? (factsBySong[spotlight.id] || []) : [];
  const activeFact = facts[factIdx]?.text || (spotlight ? "Fakten werden generiert…" : "");

  const prevSong = () => setRevealRank((r) => Math.min(ranking.length - 1, r + 1));
  const nextSong = () => setRevealRank((r) => Math.max(0, r - 1));
  const prevFact = () => { if (facts.length) setFactIdx((i) => (i - 1 + facts.length) % facts.length); };
  const nextFact = () => { if (facts.length) setFactIdx((i) => (i + 1) % facts.length); };

  if (!event) {
    return <div className="min-h-screen bg-black text-white flex items-center justify-center">Lade Bar-Modus…</div>;
  }
  const wallTime = new Date(now).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="min-h-screen bg-black text-white relative overflow-hidden">
      <div className="absolute -top-32 -left-32 w-[40vw] h-[40vw] rounded-full blur-[160px] opacity-50" style={{ background: "#FF107A" }}/>
      <div className="absolute -bottom-32 -right-32 w-[40vw] h-[40vw] rounded-full blur-[160px] opacity-30" style={{ background: "#00F0FF" }}/>

      <header className="relative z-10 px-8 py-6 flex items-center justify-between">
        <Link to={`/admin/events/${id}`} className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white">
          <ArrowLeft className="h-4 w-4"/> Bar-Modus verlassen
        </Link>
        <div className="flex items-center gap-3 font-heading text-xl font-black">
          <Disc3 className="h-6 w-6 text-brand-primary" strokeWidth={2.5}/>
          <span><span className="neon-text-primary">Party-</span>Pilot</span>
        </div>
        <div className="flex items-center gap-4 text-sm font-mono">
          <span className="inline-flex items-center gap-2 text-brand-success">
            <Users className="h-4 w-4" strokeWidth={2.5}/> {activeCount} live
          </span>
          <span className="text-zinc-500">{wallTime}</span>
        </div>
      </header>

      {/* Stage controls */}
      <div className="relative z-10 mx-8 mb-3 rounded-2xl border border-white/10 bg-black/40 px-4 py-3 flex items-center gap-3 flex-wrap" data-testid="stage-controls">
        <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-brand-secondary">Reveal</span>
        <Button size="sm" variant="ghost" onClick={prevSong} disabled={revealRank >= ranking.length - 1} data-testid="stage-prev-reveal">
          <ChevronLeft className="h-4 w-4 mr-1" strokeWidth={2.5}/> Tieferer Platz
        </Button>
        <span className="font-mono text-sm">Aktuell: <span className="text-brand-primary font-bold" data-testid="stage-reveal-rank-select">#{revealRank + 1}</span></span>
        <Button size="sm" variant="ghost" onClick={nextSong} disabled={revealRank <= 0} data-testid="stage-next-reveal">
          Höherer Platz <ChevronRight className="h-4 w-4 ml-1" strokeWidth={2.5}/>
        </Button>
        <span className="mx-2 text-zinc-600">|</span>
        <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-brand-secondary">Fakten</span>
        <Button size="sm" variant="ghost" onClick={prevFact} disabled={facts.length < 2} data-testid="stage-prev-fact">
          <ChevronLeft className="h-4 w-4" strokeWidth={2.5}/>
        </Button>
        <span className="font-mono text-xs text-zinc-400">{facts.length ? `${factIdx + 1} / ${facts.length}` : "—"}</span>
        <Button size="sm" variant="ghost" onClick={nextFact} disabled={facts.length < 2} data-testid="stage-next-fact">
          <ChevronRight className="h-4 w-4" strokeWidth={2.5}/>
        </Button>
        <Button size="sm" variant="ghost" onClick={regenerate} disabled={!spotlight} data-testid="stage-regenerate-facts">
          <RefreshCw className="h-3.5 w-3.5 mr-1" strokeWidth={2.5}/> Neu generieren
        </Button>
        <label className="ml-auto inline-flex items-center gap-2 text-xs text-zinc-400 cursor-pointer">
          <input type="checkbox" checked={hideUpcoming} onChange={(e) => setHideUpcoming(e.target.checked)} className="h-3.5 w-3.5 accent-brand-primary" data-testid="stage-hide-upcoming"/>
          <EyeOff className="h-3.5 w-3.5" strokeWidth={2.5}/> Kommende Titel ausblenden
        </label>
      </div>

      <main className="relative z-10 grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-8 px-8 pb-8" data-testid="stage-main">
        <section className="rounded-3xl border border-white/10 bg-black/40 p-10 flex flex-col justify-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.4em] text-brand-secondary mb-3">
            {revealRank === 0 ? "Aktuell auf #1" : `Reveal · Platz ${revealRank + 1}`}
          </p>
          {spotlight ? (
            <>
              <div className="flex items-center gap-6 mb-8">
                {spotlight.artwork_url && (
                  <img src={spotlight.artwork_url} alt="" className="w-32 h-32 sm:w-40 sm:h-40 rounded-2xl object-cover shadow-2xl"/>
                )}
                <div className="min-w-0">
                  {/* Artist BIGGER, Title SMALLER as requested */}
                  <p className="text-3xl sm:text-5xl lg:text-6xl font-heading font-black tracking-tight text-zinc-200 truncate" data-testid="stage-leader-artist">
                    {spotlight.artist}
                  </p>
                  <h1 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-white mt-1 truncate" data-testid="stage-leader-title">
                    {spotlight.title}
                  </h1>
                  <p className="font-mono text-sm text-brand-primary mt-3">
                    {Number(spotlight.avg_rating || 0).toFixed(2)} ★ · {spotlight.total_ratings} Stimmen · #{revealRank + 1}
                  </p>
                </div>
              </div>

              {/* Fact carousel — prominent */}
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-6" data-testid="stage-fact">
                <div className="flex items-center justify-between mb-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-brand-primary inline-flex items-center gap-2">
                    <Sparkles className="h-4 w-4" strokeWidth={2.5}/> Wusstest du?
                  </p>
                  {facts.length > 0 && (
                    <span className="font-mono text-xs text-zinc-500">{factIdx + 1} / {facts.length}</span>
                  )}
                </div>
                <p className="text-2xl sm:text-3xl lg:text-4xl leading-snug text-white font-heading font-bold">{activeFact}</p>
                <div className="mt-5 h-1.5 w-full rounded-full bg-white/5 overflow-hidden" data-testid="fact-progress-bar">
                  <div
                    className="h-full rounded-full bg-brand-primary transition-[width] duration-200 ease-linear"
                    style={{ width: `${facts.length > 0 ? Math.min(100, factProgress * 100) : 0}%` }}
                  />
                </div>
                {facts.length > 1 && (
                  <div className="mt-2 grid gap-1" style={{ gridTemplateColumns: `repeat(${facts.length}, 1fr)` }}>
                    {facts.map((_, i) => (
                      <span key={i} className={`h-0.5 rounded-full ${i === factIdx ? "bg-brand-primary" : i < factIdx ? "bg-brand-primary/40" : "bg-white/10"}`}/>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="text-2xl text-zinc-400">Noch keine Stimmen. Sobald die ersten Bewertungen reinkommen, leuchtet hier dein Track.</p>
          )}
        </section>

        {/* Side: chart visible only DOWN from current reveal (already revealed) */}
        <aside className="rounded-3xl border border-white/10 bg-black/40 p-6 max-h-[80vh] overflow-y-auto">
          <p className="font-mono text-[11px] uppercase tracking-[0.4em] text-brand-secondary mb-4">
            {hideUpcoming ? "Bereits enthüllt" : "Live-Ranking"}
          </p>
          {ranking.length === 0 ? (
            <p className="text-zinc-500 text-sm">Lade…</p>
          ) : (
            <ol className="space-y-2">
              {(hideUpcoming ? ranking.slice(revealRank, revealRank + 12) : ranking.slice(0, 12)).map((s, i) => {
                const realRank = hideUpcoming ? revealRank + i : i;
                const isSpotlight = realRank === revealRank;
                return (
                  <li key={s.id} className={`flex items-center gap-3 rounded-xl p-2 ${isSpotlight ? "bg-brand-primary/10 border border-brand-primary/30" : "bg-white/[0.02] border border-white/5"}`}>
                    <span className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-black ${isSpotlight ? "bg-brand-primary text-white" : realRank < 3 ? "bg-brand-secondary/40 text-white" : "bg-white/10 text-white"}`}>
                      {realRank + 1}
                    </span>
                    {s.artwork_url && <img src={s.artwork_url} alt="" className="w-8 h-8 rounded-md object-cover shrink-0"/>}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{s.title}</p>
                      <p className="text-[11px] text-zinc-400 truncate">{s.artist}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold text-brand-primary">{Number(s.avg_rating || 0).toFixed(1)}</p>
                      <p className="text-[10px] text-zinc-500">{s.total_ratings}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {!hideUpcoming && upcoming.length > 0 && (
            <div className="mt-4 text-[11px] text-zinc-500 font-mono">Auf den Plätzen darüber: noch geheim 🤫</div>
          )}
        </aside>
      </main>
    </div>
  );
}
