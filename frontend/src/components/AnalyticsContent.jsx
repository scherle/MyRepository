import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Star, Users, Award, Ticket, RefreshCw, Download, Mail, Tv, Image as ImageIcon, Activity, X, Sparkles, Check } from "lucide-react";
import { Button } from "../components/ui/button";
import { toast } from "../components/ui/sonner";
import { Link } from "react-router-dom";

/**
 * Reusable analytics block. Renders KPIs, share-cards, ranking, live activity, vouchers.
 * Can be dropped into any page (used both standalone and inside AdminEventEdit tab).
 */
export default function AnalyticsContent({ eventId, headerActions }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/admin/events/${eventId}/analytics`);
      setData(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); /* eslint-disable-next-line */ }, [eventId]);

  if (loading || !data) return <div className="text-zinc-400">Lade Auswertung…</div>;

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-end gap-2 flex-wrap">
        {headerActions}
        <Button variant="secondary" size="sm" onClick={async () => {
          try {
            const res = await api.get(`/admin/events/${eventId}/charts.pdf`, { responseType: "blob" });
            const url = URL.createObjectURL(res.data);
            const a = document.createElement("a");
            a.href = url; a.download = "party-pilot-charts.pdf"; a.click();
            URL.revokeObjectURL(url);
          } catch { toast.error("PDF-Download fehlgeschlagen"); }
        }} data-testid="charts-pdf-btn">
          <Download className="h-4 w-4 mr-1" strokeWidth={2.5}/> Charts als PDF
        </Button>
        <Button variant="secondary" size="sm" onClick={async () => {
          try {
            const res = await api.get(`/admin/events/${eventId}/vouchers.pdf`, { responseType: "blob" });
            const url = URL.createObjectURL(res.data);
            const a = document.createElement("a");
            a.href = url; a.download = "party-pilot-gutscheine.pdf"; a.click();
            URL.revokeObjectURL(url);
          } catch { toast.error("PDF-Download fehlgeschlagen"); }
        }} data-testid="vouchers-pdf-btn-analytics">
          <Ticket className="h-4 w-4 mr-1" strokeWidth={2.5}/> Gutscheine als PDF
        </Button>
        <Button variant="ghost" size="sm" onClick={load}>
          <RefreshCw className="h-4 w-4 mr-1" strokeWidth={2.5}/> Neu laden
        </Button>
        <Link to={`/admin/events/${eventId}/stage`} target="_blank">
          <Button size="sm" data-testid="bar-mode-btn">
            <Tv className="h-4 w-4 mr-1" strokeWidth={2.5}/> Bar-Modus
          </Button>
        </Link>
      </div>

      <ShareDownloads eventId={eventId} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Kpi icon={<Star className="h-5 w-5" strokeWidth={2.5}/>} label="Bewertungen gesamt" value={data.total_ratings} color="#FF107A"/>
        <Kpi icon={<Users className="h-5 w-5" strokeWidth={2.5}/>} label="Unique Gäste" value={data.unique_guests} color="#00F0FF"/>
        <Kpi icon={<Ticket className="h-5 w-5" strokeWidth={2.5}/>} label="Gutscheine ausgegeben" value={data.vouchers_claimed} color="#7928CA"/>
      </div>

      {/* Active guests appear ABOVE the songs as requested */}
      <div>
        <h2 className="font-heading text-2xl font-bold mb-5 flex items-center gap-2">
          <Activity className="h-5 w-5 text-brand-primary" strokeWidth={2.5}/> Aktive Gäste
        </h2>
        <LiveActivityList eventId={eventId}/>
      </div>

      <div>
        <h2 className="font-heading text-2xl font-bold mb-5 flex items-center gap-2">
          <Award className="h-5 w-5 text-brand-primary" strokeWidth={2.5}/> Ranking
        </h2>
        {data.ranking.length === 0 ? (
          <div className="glass rounded-2xl p-12 text-center text-zinc-400">Noch keine Songs im Event.</div>
        ) : (
          <div className="space-y-2" data-testid="ranking-list">
            {data.ranking.map((s) => <RankRow key={s.id} song={s}/>)}
          </div>
        )}
      </div>

      <div>
        <h2 className="font-heading text-2xl font-bold mb-5 flex items-center gap-2">
          <Ticket className="h-5 w-5 text-brand-primary" strokeWidth={2.5}/> Ausgegebene Gutscheine
        </h2>
        <VouchersTable eventId={eventId}/>
      </div>

      <div>
        <h2 className="font-heading text-2xl font-bold mb-5 flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-brand-primary" strokeWidth={2.5}/> Bar-Modus Fakten
        </h2>
        <FactsManager songs={data.ranking}/>
      </div>
    </div>
  );
}

function ShareDownloads({ eventId }) {
  const [previewFmt, setPreviewFmt] = useState(null);
  const formats = [
    { key: "a4", label: "A4 Plakat", filename: "party-pilot-plakat.png" },
    { key: "story", label: "IG Story 9:16", filename: "party-pilot-story.png" },
    { key: "post", label: "IG Post 1:1", filename: "party-pilot-post.png" },
    { key: "banner", label: "Banner 1.91:1", filename: "party-pilot-banner.png" },
  ];
  const downloadFmt = async (fmt, filename) => {
    try {
      const res = await api.get(`/admin/events/${eventId}/share/${fmt}`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url; a.download = filename; a.click();
      URL.revokeObjectURL(url);
    } catch { toast.error("Download fehlgeschlagen"); }
  };
  return (
    <>
      <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4" data-testid="share-downloads">
        <div className="flex items-center gap-2 mb-3">
          <ImageIcon className="h-4 w-4 text-brand-primary" strokeWidth={2.5}/>
          <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-brand-secondary">Share-Card Downloads</p>
        </div>
        <p className="text-sm text-zinc-400 mb-4">Klicke auf eine Karte für die Vorschau, oder lade sie direkt herunter.</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {formats.map((f) => (
            <div key={f.key} className="rounded-xl border border-white/10 bg-black/40 p-3 hover:border-brand-primary/40 transition-colors" data-testid="share-card-preview">
              <button
                type="button"
                onClick={() => setPreviewFmt(f)}
                className="block w-full text-center text-sm font-semibold text-white hover:text-brand-primary mb-2"
                data-testid={`share-preview-${f.key}`}
                data-share-format={f.key}
              >
                {f.label}
              </button>
              <Button size="sm" variant="ghost" onClick={() => downloadFmt(f.key, f.filename)} data-testid={`share-fmt-${f.key}`} data-share-card-format={f.key} className="w-full">
                <Download className="h-3 w-3 mr-1" strokeWidth={2.5}/> Download
              </Button>
            </div>
          ))}
        </div>
      </div>
      {previewFmt && <SharePreviewLightbox eventId={eventId} fmt={previewFmt} onClose={() => setPreviewFmt(null)} onDownload={() => downloadFmt(previewFmt.key, previewFmt.filename)}/>}
    </>
  );
}

function SharePreviewLightbox({ eventId, fmt, onClose, onDownload }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let url = null;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get(`/admin/events/${eventId}/share/${fmt.key}`, { responseType: "blob" });
        if (cancelled) return;
        url = URL.createObjectURL(res.data);
        setSrc(url);
      } catch (_) { toast.error("Vorschau fehlgeschlagen"); }
    })();
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [eventId, fmt.key]);
  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-6" onClick={onClose} data-testid="share-lightbox">
      <div className="relative max-w-3xl w-full" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute -top-4 -right-4 z-10 w-9 h-9 rounded-full bg-white text-black flex items-center justify-center shadow-lg hover:scale-110 transition-transform" data-testid="share-lightbox-close">
          <X className="h-4 w-4" strokeWidth={2.5}/>
        </button>
        <div className="rounded-2xl overflow-hidden border border-white/10 bg-black flex items-center justify-center min-h-[320px]">
          {src ? <img src={src} alt={fmt.label} className="max-h-[80vh] w-auto" data-testid="share-lightbox-img"/> : <span className="text-zinc-400">Lade Vorschau…</span>}
        </div>
        <div className="text-center mt-4">
          <Button onClick={onDownload} data-testid="share-lightbox-download">
            <Download className="h-4 w-4 mr-2" strokeWidth={2.5}/> {fmt.label} herunterladen
          </Button>
        </div>
      </div>
    </div>
  );
}

function LiveActivityList({ eventId }) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const { data } = await api.get(`/admin/events/${eventId}/live`);
        if (!cancelled) setRows(data || []);
      } catch (_) { /* silent */ }
    };
    tick();
    const t = setInterval(tick, 12000);
    return () => { cancelled = true; clearInterval(t); };
  }, [eventId]);
  if (rows.length === 0) {
    return <div className="glass rounded-2xl p-8 text-center text-zinc-500 text-sm">Aktuell ist niemand live im Voting.</div>;
  }
  return (
    <div className="rounded-2xl border border-white/5 overflow-hidden" data-testid="live-activity-table">
      <div className="grid grid-cols-[1fr_auto_auto] gap-4 px-5 py-3 bg-white/[0.03] border-b border-white/5 text-[10px] font-mono uppercase tracking-[0.25em] text-zinc-500">
        <span>Gast-ID</span>
        <span>Bewertet</span>
        <span>Zuletzt aktiv</span>
      </div>
      {rows.map((r) => (
        <div key={r.guest_id} className="grid grid-cols-[1fr_auto_auto] gap-4 px-5 py-3 border-b border-white/5 last:border-0" data-testid="live-row">
          <span className="font-mono text-xs text-zinc-300 truncate">{r.guest_id}</span>
          <span className="text-xs text-brand-primary font-bold">{r.rated} ★</span>
          <span className="text-[11px] text-zinc-500 font-mono">
            {new Date(r.last_seen).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </span>
        </div>
      ))}
    </div>
  );
}

function VouchersTable({ eventId }) {
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const { data } = await api.get(`/admin/events/${eventId}/vouchers`);
        if (!cancelled) setVouchers(data);
      } catch (_) {
        if (!cancelled) toast.error("Gutscheine konnten nicht geladen werden");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    const t = setInterval(load, 15000);
    return () => { cancelled = true; clearInterval(t); };
  }, [eventId]);
  if (loading) return <p className="text-zinc-500">Lade Gutscheine…</p>;
  if (vouchers.length === 0) {
    return (
      <div className="glass rounded-2xl p-12 text-center">
        <Ticket className="h-8 w-8 mx-auto text-brand-primary mb-3" strokeWidth={2.5}/>
        <p className="text-zinc-400">Bisher hat sich noch niemand einen Gutschein abgeholt.</p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-white/5 overflow-hidden" data-testid="vouchers-table">
      <div className="grid grid-cols-[1fr_2fr_auto] gap-4 px-5 py-3 bg-white/[0.03] border-b border-white/5 text-[10px] font-mono uppercase tracking-[0.25em] text-zinc-500">
        <span>Code</span>
        <span>E-Mail</span>
        <span>Ausgegeben</span>
      </div>
      {vouchers.map((v) => (
        <div key={v.code} className="grid grid-cols-[1fr_2fr_auto] gap-4 px-5 py-3 border-b border-white/5 last:border-0 hover:bg-white/[0.02]" data-testid="voucher-row">
          <span className="font-mono text-brand-primary text-sm tracking-wider">{v.code}</span>
          <span className="flex items-center gap-2 text-sm truncate">
            <Mail className="h-3.5 w-3.5 text-zinc-500 shrink-0" strokeWidth={2.5}/>
            <span className="truncate">{v.email || "—"}</span>
          </span>
          <span className="text-xs text-zinc-500 font-mono whitespace-nowrap">
            {new Date(v.created_at).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
      ))}
    </div>
  );
}

function FactsManager({ songs }) {
  const [openSong, setOpenSong] = useState(null);
  const [factsCache, setFactsCache] = useState({});
  const [busyKey, setBusyKey] = useState(null);

  const loadFacts = async (songId) => {
    setBusyKey(`load-${songId}`);
    try {
      const { data } = await api.get(`/admin/songs/${songId}/facts`);
      setFactsCache((p) => ({ ...p, [songId]: data.facts || [] }));
    } catch (_) { toast.error("Fakten konnten nicht geladen werden"); }
    finally { setBusyKey(null); }
  };

  const regenerate = async (songId) => {
    setBusyKey(`regen-${songId}`);
    try {
      const { data } = await api.post(`/admin/songs/${songId}/facts/regenerate`);
      setFactsCache((p) => ({ ...p, [songId]: data.facts || [] }));
      toast.success("Fakten neu generiert");
    } catch (e) { toast.error(e?.response?.data?.detail || "Regeneration fehlgeschlagen"); }
    finally { setBusyKey(null); }
  };

  const toggle = async (songId, idx, approved) => {
    try {
      const { data } = await api.patch(`/admin/songs/${songId}/facts/${idx}`, { approved });
      setFactsCache((p) => ({ ...p, [songId]: data.facts }));
    } catch (_) { toast.error("Aktion fehlgeschlagen"); }
  };

  if (!songs?.length) return <p className="text-sm text-zinc-500">Erst Songs anlegen, dann gibt's hier KI-Fakten zum Freigeben.</p>;

  return (
    <div className="space-y-2" data-testid="facts-manager">
      {songs.slice(0, 10).map((s) => {
        const open = openSong === s.id;
        const facts = factsCache[s.id];
        return (
          <div key={s.id} className="rounded-xl border border-white/5 bg-white/[0.02]">
            <button
              type="button"
              className="w-full flex items-center gap-3 p-3 text-left"
              onClick={() => {
                if (open) { setOpenSong(null); return; }
                setOpenSong(s.id);
                if (!facts) loadFacts(s.id);
              }}
              data-testid="facts-song-toggle"
            >
              {s.artwork_url && <img src={s.artwork_url} alt="" className="w-10 h-10 rounded-md object-cover"/>}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{s.title}</p>
                <p className="text-[11px] text-zinc-400 truncate">{s.artist}</p>
              </div>
              <span className="text-xs text-zinc-500 font-mono">{open ? "▾" : "▸"}</span>
            </button>
            {open && (
              <div className="px-3 pb-3 space-y-2">
                <div className="flex items-center justify-end">
                  <Button size="sm" variant="ghost" onClick={() => regenerate(s.id)} disabled={busyKey === `regen-${s.id}`} data-testid="regen-facts-btn">
                    <RefreshCw className="h-3 w-3 mr-1" strokeWidth={2.5}/>{busyKey === `regen-${s.id}` ? "Generiere…" : "Neu generieren"}
                  </Button>
                </div>
                {!facts && busyKey === `load-${s.id}` && <p className="text-xs text-zinc-500">Lade…</p>}
                {facts && facts.length === 0 && <p className="text-xs text-zinc-500">Noch keine Fakten – KI braucht ein paar Sekunden.</p>}
                {facts && facts.map((f, i) => (
                  <label key={i} className={`flex items-start gap-3 p-2 rounded-lg border cursor-pointer ${f.approved ? "border-brand-success/30 bg-brand-success/5" : "border-white/5 bg-black/20"}`} data-testid="fact-row">
                    <input
                      type="checkbox"
                      checked={!!f.approved}
                      onChange={(e) => toggle(s.id, i, e.target.checked)}
                      className="mt-1 h-4 w-4 accent-brand-success"
                      data-testid="fact-approve-checkbox"
                    />
                    <span className="text-sm text-white">{f.text}</span>
                    {f.approved && <Check className="h-3.5 w-3.5 text-brand-success mt-1" strokeWidth={2.5}/>}
                  </label>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Kpi({ icon, label, value, color }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-bg-secondary p-6">
      <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full blur-3xl opacity-30" style={{ background: color }}/>
      <div className="relative">
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-mono mb-4" style={{ color }}>
          {icon} {label}
        </div>
        <p className="font-heading text-5xl font-black tracking-tight">{value}</p>
      </div>
    </div>
  );
}

function RankRow({ song }) {
  const isTop = song.rank === 1;
  const pct = Math.min((song.avg_rating / 5) * 100, 100);
  return (
    <div className={`relative overflow-hidden rounded-2xl p-4 flex items-center gap-4 border ${isTop ? "border-brand-primary/50 bg-brand-primary/5" : "border-white/5 bg-white/[0.02]"}`} data-testid="ranking-row">
      <div className={`font-heading text-3xl font-black w-14 text-center ${isTop ? "neon-text-primary" : "text-zinc-500"}`}>#{song.rank}</div>
      {song.artwork_url ? <img src={song.artwork_url} alt="" className="w-14 h-14 rounded-xl object-cover"/> : <div className="w-14 h-14 rounded-xl bg-white/5"/>}
      <div className="flex-1 min-w-0">
        <p className="font-semibold truncate">{song.title}</p>
        <p className="text-xs text-zinc-400 truncate">{song.artist}</p>
        <div className="mt-2 h-1 w-full bg-white/5 rounded-full overflow-hidden">
          <div className="h-full rounded-full bg-brand-primary" style={{ width: `${pct}%` }}/>
        </div>
      </div>
      <div className="text-right shrink-0">
        <div className="flex items-center gap-1 justify-end text-brand-primary">
          <Star className="h-4 w-4 fill-current" strokeWidth={2.5}/>
          <span className="font-heading font-bold text-xl">{song.avg_rating.toFixed(2)}</span>
        </div>
        <p className="text-xs text-zinc-500 font-mono">{song.rating_count} Bewertungen</p>
      </div>
    </div>
  );
}
