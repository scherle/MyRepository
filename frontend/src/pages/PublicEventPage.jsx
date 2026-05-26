import React, { useEffect, useState, useRef, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { api, getGuestId } from "../lib/api";
import { Button } from "../components/ui/button";
import { toast } from "../components/ui/sonner";
import Footer from "../components/Footer";
import {
  Play,
  Pause,
  Star,
  MapPin,
  Calendar,
  Clock,
  Disc3,
  Ticket,
  ExternalLink,
  ArrowLeft,
  ArrowDown,
  Camera,
  CheckCircle2,
  Share2,
  Sparkles,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

const HERO_IMAGE =
  "https://images.pexels.com/photos/7258865/pexels-photo-7258865.jpeg";

export default function PublicEventPage() {
  const { slug } = useParams();
  const [event, setEvent] = useState(null);
  const [ratings, setRatings] = useState({});
  const [loading, setLoading] = useState(true);
  const [playingId, setPlayingId] = useState(null);
  const [voucher, setVoucher] = useState(null);
  const [claiming, setClaiming] = useState(false);
  const [email, setEmail] = useState("");
  const [savingRating, setSavingRating] = useState(false);
  const [topRanking, setTopRanking] = useState([]);
  const [liveCount, setLiveCount] = useState(0);
  const [now, setNow] = useState(Date.now());
  const audioRef = useRef(null);
  const guestId = getGuestId();

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/public/events/${slug}`);
      setEvent(data);
      const r = await api.get(`/public/events/${slug}/my-ratings`, { params: { guest_id: guestId } });
      setRatings(r.data.ratings || {});
    } catch (e) {
      toast.error("Event nicht gefunden");
    } finally {
      setLoading(false);
    }
  }, [slug, guestId]);

  useEffect(() => { load(); }, [load]);

  // Smart e-mail prefill (Tipp 4): re-use last voucher e-mail of this guest_id
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get("/public/last-email", { params: { guest_id: guestId } });
        if (!cancelled && data?.email) setEmail(data.email);
      } catch (_) { /* ignore */ }
    })();
    return () => { cancelled = true; };
  }, [guestId]);

  // Heartbeat + live count + top3 (Tipps 2 & 10)
  useEffect(() => {
    if (!event) return undefined;
    const tickHeartbeat = async () => {
      try {
        const { data } = await api.post(`/public/events/${slug}/heartbeat`, { guest_id: guestId });
        setLiveCount(data?.active || 0);
      } catch (_) { /* silent */ }
    };
    const tickTop3 = async () => {
      try {
        const { data } = await api.get(`/public/events/${slug}/top3`);
        setTopRanking(data?.top || []);
      } catch (_) { /* silent */ }
    };
    tickHeartbeat(); tickTop3();
    const hb = setInterval(tickHeartbeat, 15000);
    const tp = setInterval(tickTop3, 12000);
    return () => { clearInterval(hb); clearInterval(tp); };
  }, [slug, event, guestId]);

  // Countdown ticker (Tipp 3)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const playSong = (song) => {
    if (!song.preview_url) {
      toast.info("Für diesen Song gibt es keine Vorschau");
      return;
    }
    if (playingId === song.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = song.preview_url;
      audioRef.current.play().catch(() => {});
      setPlayingId(song.id);
    }
  };

  const hoverPlay = (song) => {
    if (!song.preview_url || playingId === song.id) return;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = song.preview_url;
      audioRef.current.play().catch(() => {});
      setPlayingId(song.id);
    }
  };

  const hoverStop = (song) => {
    if (playingId === song.id && audioRef.current) {
      audioRef.current.pause();
      setPlayingId(null);
    }
  };

  const setRating = async (songId, value) => {
    if (!event?.voting_open) {
      toast.info("Abstimmung ist beendet");
      return;
    }
    const prev = ratings[songId];
    setRatings({ ...ratings, [songId]: value });
    setSavingRating(true);
    try {
      await api.post(`/public/events/${slug}/rate`, {
        guest_id: guestId,
        song_id: songId,
        rating: value,
      });
      // brief flash, hides itself
      setTimeout(() => setSavingRating(false), 1200);
    } catch (err) {
      setRatings({ ...ratings, [songId]: prev });
      setSavingRating(false);
      toast.error("Speichern fehlgeschlagen");
    }
  };

  const ratedCount = Object.keys(ratings).length;
  const voucherThreshold = Math.min(
    event?.voucher_threshold || 10,
    Math.max(1, event?.songs?.length || 0)
  );

  const claimVoucher = async () => {
    if (claiming) return;
    const trimmed = email.trim();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    if (!emailValid) {
      toast.error("Bitte gib eine gültige E-Mail-Adresse ein");
      return;
    }
    setClaiming(true);
    try {
      const { data } = await api.post(`/public/events/${slug}/voucher`, {
        guest_id: guestId,
        email: trimmed,
      });
      setVoucher(data);
      setTimeout(() => {
        document.getElementById("voucher-display")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 100);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Fehler");
    } finally {
      setClaiming(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-zinc-400">Lade…</div>;
  }
  if (!event) {
    return (
      <div className="min-h-screen flex items-center justify-center text-zinc-400">
        Event nicht gefunden.
      </div>
    );
  }

  return (
    <div className="relative min-h-screen pb-32">
      {/* Top bar – über dem Hero */}
      <div className="relative z-20 flex justify-center items-center gap-2 pt-5 pb-2 px-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs sm:text-sm text-zinc-300 hover:text-white transition-colors glass rounded-full px-4 py-2"
          data-testid="back-to-events-btn"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.5} />
          Alle Events anzeigen
        </Link>
        {event.voting_open && liveCount > 0 && (
          <span
            className="inline-flex items-center gap-1.5 text-[11px] font-mono text-brand-success bg-brand-success/10 border border-brand-success/30 rounded-full px-3 py-1"
            data-testid="live-pill"
            title="Aktuell aktive Gäste"
          >
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-brand-success opacity-75 animate-ping"></span>
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-brand-success"></span>
            </span>
            {liveCount} live
          </span>
        )}
      </div>

      {/* Hero */}
      <div className="relative h-[52vh] min-h-[420px] flex items-end overflow-hidden">
        <img src={HERO_IMAGE} alt="" className="absolute inset-0 w-full h-full object-cover opacity-50"/>
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/70 to-black"/>
        <div className="grain-overlay" />
        <div className="relative mx-auto max-w-5xl px-6 md:px-10 pb-12 w-full">
          <div className="flex items-center gap-2 font-heading text-lg font-black mb-6">
            <Disc3 className="h-5 w-5 text-brand-primary" strokeWidth={2.5} />
            <span><span className="neon-text-primary">Party-</span>Pilot</span>
          </div>
          {event.genre && (
            <p className="font-mono text-xs uppercase tracking-[0.35em] text-brand-secondary mb-4">
              {event.genre}
            </p>
          )}
          <h1 className="font-heading text-4xl sm:text-5xl lg:text-7xl font-black tracking-tighter leading-[1]" data-testid="public-event-title">
            {event.title}
          </h1>
          <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-2 sm:gap-4 text-sm text-zinc-300">
            <span className="flex items-center gap-2"><MapPin className="h-4 w-4 text-brand-primary shrink-0" strokeWidth={2.5}/>{event.location}</span>
            <span className="flex items-center gap-2"><Calendar className="h-4 w-4 text-brand-primary shrink-0" strokeWidth={2.5}/>{new Date(event.event_date).toLocaleString("de-DE")}</span>
            <VotingTimeBadge event={event} now={now} />
          </div>
        </div>
      </div>

      {/* Songs */}
      <section className="mx-auto max-w-5xl px-4 sm:px-6 md:px-10 mt-10">
        {/* Status-Hinweis bei Entwurf / Beendet */}
        {event.status === "draft" && (
          <div className="mb-6 rounded-2xl border border-brand-secondary/30 bg-brand-secondary/5 p-4 text-center text-sm text-brand-secondary" data-testid="voting-draft-hint">
            🔒 Voting startet bald. Du kannst die Playlist schon mal anhören – Bewertungen sind noch nicht möglich.
          </div>
        )}
        {event.status === "closed" && (
          <div className="mb-6 rounded-2xl border border-zinc-500/30 bg-white/5 p-4 text-center text-sm text-zinc-300" data-testid="voting-closed-hint">
            Das Voting für dieses Event ist beendet. Schau dir die finale Playlist an.
          </div>
        )}

        {/* Top-3 Live (FOMO) – nur bei aktivem Voting + min. 1 Eintrag */}
        {event.voting_open && topRanking.length > 0 && (
          <div className="mb-6 rounded-2xl border border-white/5 bg-white/[0.02] p-4" data-testid="top3-live-block">
            <div className="flex items-center justify-between mb-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-brand-secondary">
                🔥 Aktuell vorn
              </p>
              <span className="text-[10px] font-mono text-zinc-500">aktualisiert sich live</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {topRanking.map((s, i) => (
                <div key={i} className="flex items-center gap-2 rounded-xl bg-black/40 border border-white/5 p-2">
                  <span className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-black ${
                    i === 0 ? "bg-brand-primary text-white" : i === 1 ? "bg-brand-secondary/60 text-black" : "bg-white/10 text-white"
                  }`}>{i + 1}</span>
                  {s.artwork_url && <img src={s.artwork_url} alt="" className="w-9 h-9 rounded-md object-cover shrink-0"/>}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate">{s.title}</p>
                    <p className="text-[10px] text-zinc-400 truncate">{s.artist}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-brand-primary">{s.avg.toFixed(1)}</p>
                    <p className="text-[9px] text-zinc-500">{s.n} Stimmen</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Voucher progress – direkt über der Song-Liste, nur wenn Gutschein aktiv */}
        {event.voucher_enabled !== false && event.voting_open && voucherThreshold > 0 && (
          <div
            className={`mb-6 rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 ${
              voucher
                ? "border-brand-success/40 bg-brand-success/5"
                : "border-brand-primary/25 bg-black/50"
            }`}
            data-testid="voucher-progress-top"
          >
            <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
              <Ticket className={`h-6 w-6 shrink-0 ${voucher ? "text-brand-success" : "text-brand-primary"}`} strokeWidth={2.5} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-[11px] sm:text-xs font-mono mb-1.5">
                  <span className="text-zinc-300 truncate">
                    {voucher ? "Drink-Gutschein freigeschaltet" : "Drink-Gutschein"}
                  </span>
                  <span className={voucher || ratedCount >= voucherThreshold ? "text-brand-success" : "text-brand-primary"}>
                    {voucher ? "✓" : `${Math.min(ratedCount, voucherThreshold)} / ${voucherThreshold}`}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      voucher ? "bg-brand-success" : "bg-brand-primary"
                    }`}
                    style={{
                      width: voucher
                        ? "100%"
                        : `${voucherThreshold ? Math.min((ratedCount / voucherThreshold) * 100, 100) : 0}%`,
                    }}
                  />
                </div>
                <p className="text-[11px] text-zinc-400 mt-2 leading-snug">
                  {voucher
                    ? `Dein Code: ${voucher.code}. Öffne ihn unten, um QR-Code & Screenshot zu zeigen.`
                    : ratedCount >= voucherThreshold
                    ? "Geschafft! Schalte deinen Gutschein unten frei."
                    : `Bewerte ${voucherThreshold - ratedCount} weitere${voucherThreshold - ratedCount === 1 ? "n" : ""} Song${voucherThreshold - ratedCount === 1 ? "" : "s"} – freischalten kannst du ihn ganz unten.`}
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                const targetId = voucher ? "voucher-display" : "voucher-cta";
                document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
              className={`shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                voucher
                  ? "bg-brand-success text-black shadow-[0_0_20px_rgba(57,255,182,0.45)]"
                  : ratedCount >= voucherThreshold
                  ? "bg-brand-primary text-white shadow-[0_0_20px_rgba(255,16,122,0.55)] animate-pulse-glow"
                  : "border border-brand-primary/40 text-brand-primary hover:bg-brand-primary/10"
              }`}
              data-testid="voucher-jump-btn"
              aria-label="Zum Gutschein-Bereich springen"
            >
              {voucher
                ? "Gutschein öffnen"
                : ratedCount >= voucherThreshold
                ? "Freischalten"
                : "Zum Gutschein"}
              <ArrowDown className="h-3.5 w-3.5" strokeWidth={2.5} />
            </button>
          </div>
        )}

        <div className="flex items-baseline justify-between mb-6">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-brand-secondary mb-1">
              Die Playlist der Nacht
            </p>
            <h2 className="font-heading text-2xl sm:text-3xl font-black tracking-tight">
              Bewerte jeden Track
            </h2>
          </div>
          <span className="text-sm text-zinc-400 font-mono shrink-0">
            {ratedCount}/{event.songs.length} bewertet
          </span>
        </div>

        {event.songs.length === 0 ? (
          <div className="glass rounded-2xl p-12 text-center text-zinc-400">
            Noch keine Songs hinterlegt.
          </div>
        ) : (
          <div className="space-y-1 sm:space-y-2" data-testid="public-songs-list">
            {event.songs.map((s, idx) => (
              <SongCard
                key={s.id}
                idx={idx + 1}
                song={s}
                rating={ratings[s.id] || 0}
                onRate={(v) => setRating(s.id, v)}
                onPlay={() => playSong(s)}
                onHoverStart={() => hoverPlay(s)}
                onHoverEnd={() => hoverStop(s)}
                playing={playingId === s.id}
                votingOpen={event.voting_open}
              />
            ))}
          </div>
        )}
      </section>

      {/* Voucher CTA */}
      {event.voucher_enabled !== false && event.voting_open && !voucher && (
        <section id="voucher-cta" className="mx-auto max-w-3xl px-4 sm:px-6 md:px-10 mt-12 scroll-mt-6">
          <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 md:p-12 border border-brand-primary/30 bg-black/60 text-center">
            <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full blur-3xl opacity-40" style={{ background: "#FF107A" }} />
            <div className="absolute -bottom-20 -left-20 w-64 h-64 rounded-full blur-3xl opacity-30" style={{ background: "#00F0FF" }} />
            <div className="relative">
              <Ticket className="h-10 w-10 mx-auto text-brand-primary mb-4" strokeWidth={2.5}/>
              <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-brand-secondary mb-3">
                Dein Dankeschön
              </p>
              <h3 className="font-heading text-3xl md:text-4xl font-black tracking-tight mb-3" data-testid="voucher-cta-title">
                {event.voucher_title || "Hol dir deinen Drink-Gutschein"}
              </h3>
              <p className="text-sm text-zinc-400 mb-6 max-w-md mx-auto" data-testid="voucher-cta-text">
                {(event.voucher_text || "Bewerte mindestens {threshold} Song{s}, um deinen persönlichen QR-Code zu erhalten.")
                  .replaceAll("{threshold}", String(voucherThreshold))
                  .replaceAll("{s}", voucherThreshold === 1 ? "" : "s")}
              </p>
              {ratedCount >= voucherThreshold && (
                <div className="max-w-sm mx-auto mb-5 text-left" data-testid="voucher-email-field">
                  <label className="block text-[10px] font-mono uppercase tracking-[0.25em] text-zinc-400 mb-2">
                    Deine E-Mail-Adresse
                  </label>
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="du@beispiel.de"
                    className="w-full rounded-xl bg-black/60 border border-white/10 px-4 py-3 text-sm focus:outline-none focus:border-brand-primary/60"
                    data-testid="voucher-email-input"
                  />
                </div>
              )}
              <Button
                size="lg"
                onClick={claimVoucher}
                disabled={ratedCount < voucherThreshold || claiming || !email.trim()}
                className={ratedCount >= voucherThreshold ? "animate-pulse-glow" : ""}
                data-testid="claim-voucher-btn"
              >
                <Ticket className="h-4 w-4 mr-2" strokeWidth={2.5}/>
                {claiming
                  ? "Lade…"
                  : ratedCount >= voucherThreshold
                  ? "Gutschein freischalten"
                  : `Noch ${voucherThreshold - ratedCount} Bewertung${voucherThreshold - ratedCount === 1 ? "" : "en"} fehlen`}
              </Button>
            </div>
          </div>
        </section>
      )}

      {voucher && (
        <section id="voucher-display" className="mx-auto max-w-md px-4 sm:px-6 mt-12 sm:mt-16 scroll-mt-6" data-testid="voucher-display">
          <VoucherCard voucher={voucher} event={event} ratings={ratings}/>
        </section>
      )}

      {/* Floating Voucher Pill – sichtbar wenn Progress-Box außerhalb des Viewports */}
      <FloatingVoucherPill
        show={event.voucher_enabled !== false && event.voting_open}
        voucher={voucher}
        ratedCount={ratedCount}
        threshold={voucherThreshold}
      />

      {/* Auto-Save Pill (Tipp 1) */}
      {savingRating && (
        <div
          className="fixed z-30 bottom-5 left-5 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-mono bg-brand-success/15 text-brand-success border border-brand-success/30 backdrop-blur-md transition-opacity"
          data-testid="autosave-pill"
        >
          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.5} />
          Gespeichert
        </div>
      )}

      {/* Audio player */}
      <audio ref={audioRef} onEnded={() => setPlayingId(null)} />
      <Footer />
    </div>
  );
}

function FloatingVoucherPill({ show, voucher, ratedCount, threshold }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!show) return undefined;
    const onScroll = () => {
      const el = document.querySelector('[data-testid="voucher-progress-top"]');
      // Hide pill when the original progress box is in view; show otherwise.
      if (!el) { setVisible(true); return; }
      const r = el.getBoundingClientRect();
      const inView = r.bottom > 0 && r.top < window.innerHeight;
      setVisible(!inView);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [show]);
  if (!show) return null;
  const done = !!voucher;
  const ready = !done && ratedCount >= threshold;
  return (
    <button
      type="button"
      onClick={() => {
        const target = done ? "voucher-display" : "voucher-cta";
        document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }}
      data-testid="floating-voucher-pill"
      className={`fixed z-30 bottom-5 right-5 sm:bottom-6 sm:right-6 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold shadow-[0_8px_30px_rgba(0,0,0,0.5)] backdrop-blur-md transition-all duration-300 ${
        visible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0 pointer-events-none"
      } ${
        done
          ? "bg-brand-success text-black"
          : ready
          ? "bg-brand-primary text-white animate-pulse-glow"
          : "bg-black/80 text-white border border-brand-primary/40"
      }`}
      aria-label="Zum Drink-Gutschein"
    >
      <Ticket className="h-3.5 w-3.5" strokeWidth={2.5} />
      <span>
        {done ? `Code ${voucher.code}` : ready ? "Jetzt freischalten" : `Drink-Gutschein ${ratedCount}/${threshold}`}
      </span>
      <ArrowDown className="h-3 w-3" strokeWidth={2.5} />
    </button>
  );
}

function SongCard({ idx, song, rating, onRate, onPlay, onHoverStart, onHoverEnd, playing, votingOpen }) {
  // Only attach hover-to-play on devices with a fine pointer (mouse, trackpad).
  // Phones/tablets keep the explicit Play/Pause button without surprise audio.
  const hoverProps = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ? { onMouseEnter: onHoverStart, onMouseLeave: onHoverEnd }
    : {};
  return (
    <div
      {...hoverProps}
      className="flex items-center gap-2.5 sm:gap-4 px-1 sm:px-4 py-2 sm:py-3 sm:rounded-2xl sm:bg-white/[0.02] sm:border sm:border-white/5 border-b border-white/5 sm:border-b-0 sm:hover:border-brand-primary/30 transition-colors"
      data-testid="public-song-card"
    >
      <span className="font-mono text-xs text-zinc-500 w-5 text-center hidden sm:block">{String(idx).padStart(2, "0")}</span>
      <div className="relative w-12 h-12 sm:w-16 sm:h-16 rounded-lg sm:rounded-xl overflow-hidden shrink-0 bg-white/5 group">
        {song.artwork_url ? (
          <img src={song.artwork_url} alt="" className="w-full h-full object-cover"/>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-brand-primary">
            <Disc3 className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={2.5}/>
          </div>
        )}
        <button
          onClick={onPlay}
          className="absolute inset-0 bg-black/50 flex items-center justify-center backdrop-blur-sm opacity-80 hover:opacity-100 transition-opacity"
          data-testid="public-song-play-btn"
          aria-label="Preview abspielen"
        >
          {playing ? <Pause className="h-5 w-5 sm:h-6 sm:w-6 text-white" strokeWidth={2.5}/> : <Play className="h-5 w-5 sm:h-6 sm:w-6 text-white" strokeWidth={2.5}/>}
        </button>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] sm:text-base font-semibold leading-tight truncate">{song.title}</p>
        <p className="text-[11px] sm:text-xs text-zinc-400 truncate">{song.artist}</p>
        {song.spotify_url && (
          <a href={song.spotify_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 mt-0.5 text-[10px] sm:text-[11px] text-brand-secondary hover:text-white" data-testid="public-song-spotify">
            Spotify <ExternalLink className="h-3 w-3"/>
          </a>
        )}
      </div>
      <StarRating rating={rating} onChange={onRate} disabled={!votingOpen} songId={song.id}/>
    </div>
  );
}

function StarRating({ rating, onChange, disabled, songId }) {
  const [hover, setHover] = useState(0);
  const display = hover || rating;
  return (
    <div className="flex items-center -mr-1 sm:-mr-0 shrink-0" onMouseLeave={() => setHover(0)} data-testid="star-rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          onClick={() => !disabled && onChange(n)}
          onMouseEnter={() => setHover(n)}
          disabled={disabled}
          className={`p-0.5 sm:p-1 transition-transform hover:scale-110 disabled:cursor-not-allowed ${
            n <= display ? "text-brand-primary star-glow" : "text-zinc-700"
          }`}
          data-testid={`star-${songId}-${n}`}
          aria-label={`${n} Sterne`}
        >
          <Star
            className="h-4 w-4 sm:h-6 sm:w-6"
            strokeWidth={2.5}
            fill={n <= display ? "currentColor" : "none"}
          />
        </button>
      ))}
    </div>
  );
}

function VoucherCard({ voucher, event, ratings }) {
  const qrValue = `PARTYPILOT|${event.slug}|${voucher.code}`;
  // Tipp 6: „Dein Geschmack heute Abend"
  const fives = Object.values(ratings || {}).filter((r) => r === 5).length;
  const fours = Object.values(ratings || {}).filter((r) => r === 4).length;
  const tasteLine =
    fives >= 5 ? `Deutliche Ansage: ${fives}× volle 5 Sterne. Du weißt, was du willst. 🔥` :
    fives >= 2 ? `${fives} Tracks mit voller Punktzahl – heute Abend ist klar dein Sound dabei. ✨` :
    fours >= 3 ? `${fours} starke 4-Sterne-Songs – Geschmack mit Anspruch. 🎯` :
    "Saubere Auswahl. 👌";

  // Share (Tipp 5)
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/e/${event.slug}` : "";
  const shareText = `Ich war bei „${event.title}" 🎧 Mein Code: ${voucher.code}`;
  const doShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Party-Pilot", text: shareText, url: shareUrl });
        return;
      } catch (_) { /* user cancelled */ }
    }
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      toast.success("In Zwischenablage kopiert");
    } catch (_) {
      toast.info("Lange auf den Code drücken zum Kopieren");
    }
  };

  return (
    <div className="relative rounded-3xl border border-brand-primary/30 bg-black/80 p-5 sm:p-7 overflow-hidden text-center" style={{ boxShadow: "0 0 50px rgba(255,16,122,0.25)" }} data-testid="voucher-card">
      <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full blur-3xl opacity-40" style={{ background: "#FF107A" }} />
      <div className="relative">
        <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-brand-secondary mb-2">
          Drink-Gutschein
        </p>
        <h3 className="font-heading text-xl sm:text-2xl font-black tracking-tight mb-1">Party-Pilot</h3>
        <p className="text-sm text-white font-semibold mb-3 px-2 break-words">{voucher.event_title}</p>
        <div className="flex flex-col gap-1 text-[11px] text-zinc-400 mb-4 font-mono">
          <span className="inline-flex items-center justify-center gap-1.5">
            <MapPin className="h-3 w-3 text-brand-primary" strokeWidth={2.5}/>{event.location}
          </span>
          <span className="inline-flex items-center justify-center gap-1.5">
            <Calendar className="h-3 w-3 text-brand-primary" strokeWidth={2.5}/>
            {new Date(event.event_date).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
        <div className="bg-white p-3 sm:p-4 rounded-2xl mx-auto w-fit mb-4" style={{ boxShadow: "0 0 30px rgba(255,255,255,0.4)" }}>
          <QRCodeSVG value={qrValue} size={150} level="H"/>
        </div>
        <div className="inline-block rounded-xl border border-brand-primary/40 bg-black/50 px-4 py-2 font-mono text-base sm:text-lg tracking-[0.25em] text-brand-primary neon-text-primary mb-3" data-testid="voucher-code">
          {voucher.code}
        </div>
        <p className="text-[11px] text-zinc-500 mb-3">Zeige Code &amp; QR an der Bar.</p>
        <div className="flex items-start gap-2 text-[11px] text-brand-secondary bg-brand-secondary/5 border border-brand-secondary/20 rounded-xl px-3 py-2 text-left mb-3">
          <Camera className="h-4 w-4 mt-0.5 shrink-0" strokeWidth={2.5}/>
          <span>Mach am besten direkt einen Screenshot – dann brauchst du an der Bar kein Internet mehr.</span>
        </div>
        <div className="flex items-start gap-2 text-[11px] text-zinc-300 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-left mb-3" data-testid="taste-summary">
          <Sparkles className="h-4 w-4 mt-0.5 shrink-0 text-brand-primary" strokeWidth={2.5}/>
          <span>{tasteLine}</span>
        </div>
        <button
          type="button"
          onClick={doShare}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold bg-white/10 hover:bg-white/15 text-white border border-white/15 transition-colors"
          data-testid="share-btn"
        >
          <Share2 className="h-3.5 w-3.5" strokeWidth={2.5}/>
          Teilen
        </button>
      </div>
    </div>
  );
}

function VotingTimeBadge({ event, now }) {
  const end = new Date(event.voting_end).getTime();
  const diffMs = end - now;
  const minutes = Math.floor(diffMs / 60000);
  const isLive = event.voting_open;
  const showCountdown = isLive && diffMs > 0 && minutes < 60;
  if (!isLive) {
    return (
      <span className="flex items-center gap-2">
        <Clock className="h-4 w-4 text-brand-primary shrink-0" strokeWidth={2.5}/>
        Voting beendet
      </span>
    );
  }
  if (showCountdown) {
    const total = Math.max(0, Math.floor(diffMs / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return (
      <span
        className="inline-flex items-center gap-2 text-brand-primary font-mono"
        data-testid="voting-countdown"
      >
        <Clock className="h-4 w-4 shrink-0" strokeWidth={2.5}/>
        Voting endet in {String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-2">
      <Clock className="h-4 w-4 text-brand-primary shrink-0" strokeWidth={2.5}/>
      Voting bis {new Date(event.voting_end).toLocaleString("de-DE")}
    </span>
  );
}
