import React, { useEffect, useState, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../lib/api";
import AdminShell from "../components/AdminShell";
import AnalyticsContent from "../components/AnalyticsContent";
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
  DialogFooter,
} from "../components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Plus, Search, Trash2, Play, Pause, Save, Link as LinkIcon, Music2, ArrowLeft, GripVertical, Check, Pencil, AlertTriangle, Lock, Unlock } from "lucide-react";
import { toast } from "../components/ui/sonner";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

function toInputDT(d) {
  const date = d instanceof Date ? d : new Date(d);
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function AdminEventEdit() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/admin/events/${id}`);
      setEvent(data);
      setForm({
        title: data.title,
        genre: data.genre || "",
        location: data.location,
        event_date: toInputDT(data.event_date),
        voting_end: toInputDT(data.voting_end),
        voucher_threshold: data.voucher_threshold || 10,
        voucher_enabled: data.voucher_enabled !== false,
        voucher_title: data.voucher_title || "Hol dir deinen Drink-Gutschein",
        voucher_text: data.voucher_text || "Bewerte mindestens {threshold} Song{s}, um deinen persönlichen QR-Code zu erhalten.",
      });
    } catch (e) {
      toast.error("Event nicht gefunden");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const saveMeta = async () => {
    setSaving(true);
    try {
      await api.put(`/admin/events/${id}`, {
        title: form.title,
        genre: form.genre || null,
        location: form.location,
        event_date: new Date(form.event_date).toISOString(),
        voting_end: new Date(form.voting_end).toISOString(),
        voucher_threshold: Math.max(1, parseInt(form.voucher_threshold, 10) || 10),
        voucher_enabled: form.voucher_enabled,
        voucher_title: form.voucher_title,
        voucher_text: form.voucher_text,
      });
      toast.success("Event gespeichert");
      load();
    } catch (e) {
      toast.error("Speichern fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (next, confirm = false) => {
    try {
      await api.post(`/admin/events/${id}/status`, { status: next, confirm });
      toast.success(next === "active" ? "Voting ist jetzt aktiv" : next === "draft" ? "Status: Entwurf" : "Voting beendet");
      load();
      return true;
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Status konnte nicht geändert werden");
      return false;
    }
  };

  const renameTitle = async (next) => {
    if (!next.trim() || next === event.title) return;
    try {
      await api.put(`/admin/events/${id}`, { title: next });
      toast.success("Titel gespeichert");
      load();
    } catch (e) {
      toast.error("Speichern fehlgeschlagen");
    }
  };

  if (loading || !event) {
    return (
      <AdminShell active="events">
        <div className="text-zinc-400">Lade Event…</div>
      </AdminShell>
    );
  }

  return (
    <AdminShell active="events">
      <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white mb-6" data-testid="back-to-dashboard">
        <ArrowLeft className="h-4 w-4" /> Zurück
      </Link>

      <div className="flex items-baseline justify-between mb-6 flex-wrap gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-brand-secondary mb-2">
            Event bearbeiten
          </p>
          <InlineTitleEditor value={event.title} onSave={renameTitle}/>
        </div>
      </div>

      {/* Status workflow */}
      <StatusWorkflow event={event} onSetStatus={setStatus}/>

      <Tabs defaultValue="songs">
        <TabsList>
          <TabsTrigger value="songs" data-testid="tab-songs">Songs ({event.songs.length})</TabsTrigger>
          <TabsTrigger value="analytics" data-testid="tab-auswertung">Auswertung</TabsTrigger>
          <TabsTrigger value="meta" data-testid="tab-event-daten">Event-Daten</TabsTrigger>
        </TabsList>

        <TabsContent value="meta">
          <div className="max-w-2xl glass rounded-2xl p-8 space-y-5">
            <div>
              <Label className="mb-2 block">Titel</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} data-testid="meta-title-input"/>
            </div>
            <div>
              <Label className="mb-2 block">Musikrichtung</Label>
              <Input value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} data-testid="meta-genre-input"/>
            </div>
            <div>
              <Label className="mb-2 block">Location</Label>
              <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} data-testid="meta-location-input"/>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="mb-2 block">Event-Datum</Label>
                <Input type="datetime-local" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} data-testid="meta-event-date-input"/>
              </div>
              <div>
                <Label className="mb-2 block">Voting-Ende</Label>
                <Input type="datetime-local" value={form.voting_end} onChange={(e) => setForm({ ...form, voting_end: e.target.value })} data-testid="meta-voting-end-input"/>
              </div>
            </div>
            <div>
              <Label className="mb-2 block">Bewertungen für Gutschein</Label>
              <Input type="number" min="1" value={form.voucher_threshold} onChange={(e) => setForm({ ...form, voucher_threshold: e.target.value })} data-testid="meta-voucher-threshold-input"/>
              <p className="text-[11px] text-zinc-500 mt-1">Anzahl Songs, die ein Gast bewerten muss, um einen Gutschein zu erhalten. Wird automatisch auf die Anzahl der hinterlegten Songs begrenzt.</p>
            </div>

            {/* Voucher Toggle + Editor */}
            <div className="rounded-xl border border-white/5 p-4 bg-black/30 space-y-3" data-testid="voucher-editor">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.voucher_enabled}
                  onChange={(e) => setForm({ ...form, voucher_enabled: e.target.checked })}
                  className="h-4 w-4 accent-brand-primary"
                  data-testid="voucher-enabled-toggle"
                />
                <span className="text-sm text-white font-semibold">Drink-Gutschein anbieten</span>
              </label>
              <p className="text-[11px] text-zinc-500 pl-7 -mt-1">
                Wenn deaktiviert, sehen Gäste keinen Gutschein-Bereich. Bewertet wird trotzdem.
              </p>
              {form.voucher_enabled && (
                <div className="space-y-3 pt-2">
                  <div>
                    <Label className="mb-1 block text-xs">Überschrift auf Gutschein-Karte</Label>
                    <Input
                      value={form.voucher_title}
                      onChange={(e) => setForm({ ...form, voucher_title: e.target.value })}
                      placeholder="Hol dir deinen Drink-Gutschein"
                      data-testid="voucher-title-input"
                    />
                  </div>
                  <div>
                    <Label className="mb-1 block text-xs">Beschreibungstext</Label>
                    <textarea
                      rows={3}
                      value={form.voucher_text}
                      onChange={(e) => setForm({ ...form, voucher_text: e.target.value })}
                      placeholder="Bewerte mindestens {threshold} Song{s}, um deinen QR-Code zu erhalten."
                      className="w-full rounded-md bg-black/60 border border-white/10 px-3 py-2 text-sm focus:outline-none focus:border-brand-primary/60"
                      data-testid="voucher-text-input"
                    />
                    <p className="text-[10px] text-zinc-500 mt-1">
                      Platzhalter: <code className="text-brand-secondary">{`{threshold}`}</code> = Mindestanzahl, <code className="text-brand-secondary">{`{s}`}</code> = „s" bei Mehrzahl.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <Button onClick={saveMeta} disabled={saving} data-testid="meta-save-btn">
              <Save className="h-4 w-4 mr-2" strokeWidth={2.5} />
              {saving ? "Speichere…" : "Änderungen speichern"}
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="songs">
          <SongsManager eventId={id} songs={event.songs} onChange={load} frozen={event.frozen}/>
        </TabsContent>

        <TabsContent value="analytics">
          <AnalyticsContent eventId={id}/>
        </TabsContent>
      </Tabs>
    </AdminShell>
  );
}

function InlineTitleEditor({ value, onSave }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(value);
  useEffect(() => { setV(value); }, [value]);
  const startEdit = () => setEditing(true);
  const commit = () => { onSave(v); setEditing(false); };
  const cancel = () => { setV(value); setEditing(false); };
  if (editing) {
    return (
      <div className="flex items-center gap-2 max-w-full" data-testid="event-title-editor">
        <Input
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") cancel(); }}
          autoFocus
          className="font-heading text-2xl font-black h-12"
          data-testid="event-title-input"
        />
        <Button size="sm" onClick={commit} data-testid="event-title-save-btn">Speichern</Button>
        <Button size="sm" variant="ghost" onClick={cancel} data-testid="event-title-cancel-btn">Abbrechen</Button>
      </div>
    );
  }
  return (
    <div className="inline-flex items-center gap-3 group">
      <h1
        className="font-heading text-4xl font-black tracking-tight cursor-pointer hover:text-brand-primary transition-colors"
        onClick={startEdit}
        title="Klicken zum Umbenennen"
        data-testid="event-title-display"
      >
        {value}
      </h1>
      <button
        type="button"
        onClick={startEdit}
        className="text-zinc-500 hover:text-brand-secondary transition-colors"
        title="Umbenennen"
        data-testid="event-title-edit-btn"
      >
        <Pencil className="h-4 w-4" strokeWidth={2.5}/>
      </button>
    </div>
  );
}

function StatusWorkflow({ event, onSetStatus }) {
  const status = event.status || "draft";
  const [closeOpen, setCloseOpen] = useState(false);
  const [reactivateOpen, setReactivateOpen] = useState(false);

  const stepCls = (active) => active ? "border-brand-primary/60 bg-brand-primary/10 text-white" : "border-white/10 bg-white/[0.02] text-zinc-500";

  return (
    <div className="mb-8 rounded-2xl border border-white/5 bg-black/30 p-5" data-testid="status-switcher">
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-[11px] font-mono uppercase tracking-[0.25em] text-zinc-500">Status:</span>
        <div className={`px-3 py-1 rounded-full border text-xs font-semibold ${stepCls(status === "draft")}`} data-testid="status-step-draft">Entwurf</div>
        <span className="text-zinc-600">→</span>
        <div className={`px-3 py-1 rounded-full border text-xs font-semibold ${stepCls(status === "active")}`} data-testid="status-step-active">Aktiv</div>
        <span className="text-zinc-600">→</span>
        <div className={`px-3 py-1 rounded-full border text-xs font-semibold ${stepCls(status === "closed")}`} data-testid="status-step-closed">Beendet</div>
        <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-mono" data-testid="revisionssicher-indicator">
          {event.frozen ? <Lock className="h-3.5 w-3.5 text-amber-400" strokeWidth={2.5}/> : <Unlock className="h-3.5 w-3.5 text-zinc-500" strokeWidth={2.5}/>}
          <span className={event.frozen ? "text-amber-400" : "text-zinc-500"}>
            {event.frozen ? "revisionssicher" : "Songs editierbar"}
          </span>
        </span>
      </div>
      <p className="text-[11px] text-zinc-500 mt-3">
        Songs sind so lange editierbar, bis die <strong>erste Bewertung</strong> eingeht – dann wird das Event automatisch revisionssicher eingefroren.
      </p>
      <div className="mt-4 flex items-center gap-2 flex-wrap">
        {status === "draft" && (
          <Button size="sm" onClick={() => onSetStatus("active")} data-testid="status-activate-btn">
            Voting jetzt aktivieren
          </Button>
        )}
        {status === "active" && (
          <Button size="sm" variant="secondary" onClick={() => setCloseOpen(true)} data-testid="status-close-btn">
            Voting jetzt beenden
          </Button>
        )}
        {status === "closed" && !event.frozen && (
          <Button size="sm" variant="ghost" onClick={() => onSetStatus("draft")} data-testid="status-draft-btn">
            Zurück in den Entwurf
          </Button>
        )}
        {status === "closed" && event.frozen && (
          <Button size="sm" variant="ghost" onClick={() => setReactivateOpen(true)} data-testid="status-unfreeze-btn">
            <AlertTriangle className="h-3.5 w-3.5 mr-1 text-amber-400" strokeWidth={2.5}/>
            Zurück in Entwurf (Revisionssicherheit aufheben)
          </Button>
        )}
        {status === "active" && (
          <Button size="sm" variant="ghost" onClick={() => onSetStatus("draft", true)} data-testid="status-draft-from-active-btn">
            Zurück in den Entwurf
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={closeOpen}
        onOpenChange={setCloseOpen}
        title="Voting wirklich beenden?"
        description="Gäste können danach keine neuen Bewertungen mehr abgeben. Du kannst es später wieder in den Entwurf-Modus zurücksetzen, eingegangene Bewertungen bleiben aber erhalten."
        confirmLabel="Ja, beenden"
        onConfirm={async () => { const ok = await onSetStatus("closed", true); if (ok) setCloseOpen(false); }}
        testId="confirm-close-dialog"
      />
      <ConfirmDialog
        open={reactivateOpen}
        onOpenChange={setReactivateOpen}
        title="Revisionssicherheit aufheben?"
        description="Dieses Event hat bereits Bewertungen. Wenn du zurück in den Entwurf gehst, werden die bestehenden Bewertungen NICHT gelöscht – aber du kannst die Songliste wieder ändern. Bist du sicher?"
        confirmLabel="Ja, freigeben"
        destructive
        onConfirm={async () => { const ok = await onSetStatus("draft", true); if (ok) setReactivateOpen(false); }}
        testId="confirm-reactivate-dialog"
      />
    </div>
  );
}

function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, onConfirm, destructive, testId }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid={testId}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} data-testid="confirm-cancel-btn">Abbrechen</Button>
          <Button onClick={onConfirm} className={destructive ? "bg-brand-error text-white hover:bg-brand-error/90" : ""} data-testid="confirm-ok-btn">{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SongsManager({ eventId, songs, onChange, frozen }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [localSongs, setLocalSongs] = useState(songs);
  const [selected, setSelected] = useState(new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);
  const localSongsCount = localSongs.length;

  useEffect(() => { setLocalSongs(songs); setSelected(new Set()); }, [songs]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const toggleSel = (id) => {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };
  const toggleAll = () => {
    setSelected((prev) => prev.size === localSongs.length ? new Set() : new Set(localSongs.map((s) => s.id)));
  };
  const bulkDelete = async () => {
    try {
      const ids = Array.from(selected);
      await api.post(`/admin/events/${eventId}/songs/bulk-delete`, { song_ids: ids });
      toast.success(`${ids.length} Song${ids.length === 1 ? "" : "s"} entfernt`);
      setSelected(new Set());
      setConfirmBulk(false);
      onChange();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Bulk-Löschen fehlgeschlagen");
    }
  };

  const handleDragEnd = async (event) => {
    if (frozen) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = localSongs.findIndex((s) => s.id === active.id);
    const newIdx = localSongs.findIndex((s) => s.id === over.id);
    const reordered = arrayMove(localSongs, oldIdx, newIdx);
    setLocalSongs(reordered);
    try {
      await api.put(`/admin/events/${eventId}/songs/reorder`, {
        song_ids: reordered.map((s) => s.id),
      });
      toast.success("Reihenfolge gespeichert");
      onChange();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Reihenfolge konnte nicht gespeichert werden");
      setLocalSongs(songs);
    }
  };

  const deleteSong = async (sid) => {
    if (frozen) return;
    try {
      await api.delete(`/admin/events/${eventId}/songs/${sid}`);
      toast.success("Song entfernt");
      onChange();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Entfernen fehlgeschlagen");
    }
  };

  return (
    <div className="space-y-4">
      {frozen && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-amber-300" data-testid="songs-frozen-hint">
          🔒 Dieses Event wurde bereits aktiviert – die Songliste ist revisionssicher eingefroren.
        </div>
      )}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <p className="text-sm text-zinc-400">
          {localSongsCount} Song{localSongsCount === 1 ? "" : "s"}{!frozen && " · Ziehe die Einträge per Drag & Drop, um sie zu sortieren"}
        </p>
        <div className="flex gap-2">
          <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
            <DialogTrigger asChild>
              <Button disabled={frozen} data-testid="itunes-search-btn">
                <Search className="h-4 w-4 mr-2" strokeWidth={2.5} />
                iTunes-Suche
              </Button>
            </DialogTrigger>
            <ItunesSearchDialog eventId={eventId} onAdded={onChange} />
          </Dialog>
          <Dialog open={manualOpen} onOpenChange={setManualOpen}>
            <DialogTrigger asChild>
              <Button variant="secondary" disabled={frozen} data-testid="manual-add-btn">
                <Plus className="h-4 w-4 mr-2" strokeWidth={2.5} />
                Manuell
              </Button>
            </DialogTrigger>
            <ManualAddDialog eventId={eventId} onAdded={() => { setManualOpen(false); onChange(); }} />
          </Dialog>
        </div>
      </div>

      {!frozen && localSongs.length > 0 && (
        <div className="flex items-center gap-3 p-3 rounded-xl border border-white/5 bg-white/[0.02]" data-testid="bulk-bar">
          <label className="inline-flex items-center gap-2 cursor-pointer text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={selected.size === localSongs.length}
              onChange={toggleAll}
              ref={(el) => { if (el) el.indeterminate = selected.size > 0 && selected.size < localSongs.length; }}
              className="h-4 w-4 accent-brand-primary"
              data-testid="bulk-select-all"
            />
            Alle auswählen
          </label>
          <span className="text-xs text-zinc-500 font-mono">{selected.size} ausgewählt</span>
          <Button
            size="sm"
            variant="ghost"
            disabled={selected.size === 0}
            onClick={() => setConfirmBulk(true)}
            data-testid="bulk-delete-btn"
            className="ml-auto text-brand-error hover:text-brand-error"
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" strokeWidth={2.5}/> Auswahl löschen
          </Button>
        </div>
      )}

      <Dialog open={confirmBulk} onOpenChange={setConfirmBulk}>
        <DialogContent data-testid="bulk-confirm-dialog">
          <DialogHeader>
            <DialogTitle>{selected.size} Song{selected.size === 1 ? "" : "s"} wirklich löschen?</DialogTitle>
            <DialogDescription>Bewertungen zu diesen Songs werden ebenfalls entfernt. Aktion kann nicht rückgängig gemacht werden.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setConfirmBulk(false)}>Abbrechen</Button>
            <Button onClick={bulkDelete} className="bg-brand-error text-white hover:bg-brand-error/90" data-testid="bulk-confirm-btn">Endgültig löschen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {localSongs.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center">
          <Music2 className="h-8 w-8 mx-auto text-brand-primary mb-3" strokeWidth={2.5} />
          <p className="text-zinc-400">Noch keine Songs. Füge den ersten Track hinzu.</p>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={localSongs.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2" data-testid="songs-list">
              {localSongs.map((s, idx) => (
                <SortableSongRow
                  key={s.id}
                  idx={idx + 1}
                  song={s}
                  onDelete={() => deleteSong(s.id)}
                  frozen={frozen}
                  selected={selected.has(s.id)}
                  onToggleSel={() => toggleSel(s.id)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

function SortableSongRow({ idx, song, onDelete, frozen, selected, onToggleSel }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: song.id, disabled: frozen });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.7 : 1,
    zIndex: isDragging ? 20 : 1,
  };
  return (
    <div ref={setNodeRef} style={style}>
      <SongRow
        idx={idx}
        song={song}
        onDelete={onDelete}
        dragHandle={frozen ? null : { ...attributes, ...listeners }}
        frozen={frozen}
        selected={selected}
        onToggleSel={onToggleSel}
      />
    </div>
  );
}

function SongRow({ idx, song, onDelete, dragHandle, frozen, selected, onToggleSel }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);

  const toggle = () => {
    if (!audioRef.current || !song.preview_url) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play();
      setPlaying(true);
    }
  };

  return (
    <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.05] transition-colors" data-testid="admin-song-row">
      {!frozen && onToggleSel && (
        <input
          type="checkbox"
          checked={!!selected}
          onChange={onToggleSel}
          className="h-4 w-4 accent-brand-primary shrink-0"
          data-testid="song-select-checkbox"
          aria-label="Song auswählen"
        />
      )}
      {dragHandle && (
        <button
          type="button"
          className="cursor-grab active:cursor-grabbing text-zinc-500 hover:text-brand-secondary touch-none"
          {...dragHandle}
          data-testid="drag-handle"
          aria-label="Ziehen zum Sortieren"
        >
          <GripVertical className="h-5 w-5" strokeWidth={2.5} />
        </button>
      )}
      <span className="font-mono text-sm text-zinc-500 w-8 text-center">{String(idx).padStart(2, "0")}</span>
      <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-white/5">
        {song.artwork_url ? (
          <img src={song.artwork_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-brand-primary">
            <Music2 className="h-5 w-5" strokeWidth={2.5} />
          </div>
        )}
        {song.preview_url && (
          <button onClick={toggle} className="absolute inset-0 bg-black/40 hover:bg-black/60 flex items-center justify-center backdrop-blur-sm transition-opacity" data-testid="admin-song-preview-btn">
            {playing ? <Pause className="h-5 w-5 text-white" /> : <Play className="h-5 w-5 text-white" />}
          </button>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold truncate">{song.title}</p>
        <p className="text-xs text-zinc-400 truncate">{song.artist}</p>
      </div>
      {song.spotify_url && (
        <a href={song.spotify_url} target="_blank" rel="noreferrer" className="text-brand-secondary hover:text-white" data-testid="admin-song-spotify">
          <LinkIcon className="h-4 w-4" strokeWidth={2.5} />
        </a>
      )}
      <Button variant="ghost" size="icon" onClick={onDelete} disabled={frozen} data-testid="admin-song-delete-btn">
        <Trash2 className="h-4 w-4 text-brand-error" strokeWidth={2.5} />
      </Button>
      {song.preview_url && (
        <audio ref={audioRef} src={song.preview_url} onEnded={() => setPlaying(false)} />
      )}
    </div>
  );
}

function ItunesSearchDialog({ eventId, onAdded }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState({});
  const [added, setAdded] = useState({});
  const [spotifyMap, setSpotifyMap] = useState({});
  const dirtyRef = useRef(false);

  // Live-search with debounce so the dialog stays open and updates as you type.
  useEffect(() => {
    if (!q.trim()) { setResults([]); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await api.get(`/itunes/search`, { params: { q } });
        setResults(data.results || []);
      } catch (err) {
        // silent during typing
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  // Notify parent only when the dialog actually unmounts (close), so that
  // re-render of the parent's <Tabs> after a mid-session add can't tear the
  // dialog down beneath us.
  useEffect(() => {
    return () => {
      if (dirtyRef.current && onAdded) onAdded();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const add = async (r, idx) => {
    setAdding((prev) => ({ ...prev, [idx]: true }));
    try {
      await api.post(`/admin/events/${eventId}/songs`, {
        title: r.title,
        artist: r.artist,
        artwork_url: r.artwork_url,
        preview_url: r.preview_url,
        spotify_url: spotifyMap[idx] || null,
      });
      toast.success(`„${r.title}" hinzugefügt`);
      setAdded((prev) => ({ ...prev, [idx]: true }));
      dirtyRef.current = true;
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Hinzufügen fehlgeschlagen");
    } finally {
      setAdding((prev) => ({ ...prev, [idx]: false }));
    }
  };

  return (
    <DialogContent
      className="max-w-2xl"
      data-testid="itunes-search-dialog"
      onInteractOutside={(e) => e.preventDefault()}
    >
      <DialogHeader>
        <DialogTitle>iTunes-Suche</DialogTitle>
        <DialogDescription>
          Tippe einen Titel oder Künstler ein – die 5 populärsten Treffer erscheinen automatisch.
          Plus-Button fügt sie zur Playlist hinzu, ohne dass sich die Suche schließt.
        </DialogDescription>
      </DialogHeader>
      <div className="flex items-center gap-2">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="z. B. The Weeknd Blinding Lights"
          autoFocus
          data-testid="itunes-search-input"
        />
        {searching && <span className="text-xs text-zinc-500 font-mono">sucht…</span>}
      </div>
      <div className="max-h-[55vh] overflow-y-auto space-y-2 mt-2">
        {results.map((r, idx) => {
          const isAdded = !!added[idx];
          return (
            <div
              key={idx}
              className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                isAdded
                  ? "bg-brand-success/5 border-brand-success/30"
                  : "bg-white/[0.02] border-white/5 hover:border-brand-primary/30"
              }`}
              data-testid="itunes-result-row"
            >
              {r.artwork_url && <img src={r.artwork_url} className="w-12 h-12 rounded-lg object-cover" alt=""/>}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{r.title}</p>
                <p className="text-xs text-zinc-400 truncate">{r.artist}</p>
                <Input
                  className="mt-1 h-8 text-xs"
                  placeholder="Optional: Spotify-Link"
                  value={spotifyMap[idx] || ""}
                  onChange={(e) => setSpotifyMap({ ...spotifyMap, [idx]: e.target.value })}
                  data-testid="itunes-spotify-input"
                />
              </div>
              <Button
                size="icon"
                onClick={() => add(r, idx)}
                disabled={adding[idx] || isAdded || !r.preview_url}
                title={isAdded ? "Bereits hinzugefügt" : "Hinzufügen"}
                data-testid="itunes-add-btn"
                className={isAdded ? "bg-brand-success text-black hover:bg-brand-success" : ""}
              >
                {isAdded ? <Check className="h-4 w-4" strokeWidth={2.5}/> : <Plus className="h-4 w-4" strokeWidth={2.5}/>}
              </Button>
            </div>
          );
        })}
        {!searching && results.length === 0 && q.trim() && (
          <p className="text-center text-sm text-zinc-500 py-8">Keine Treffer mit Vorschau gefunden.</p>
        )}
        {!q.trim() && (
          <p className="text-center text-sm text-zinc-500 py-8">Tippe einen Künstler oder Titel.</p>
        )}
      </div>
    </DialogContent>
  );
}

function ManualAddDialog({ eventId, onAdded }) {
  const [form, setForm] = useState({ title: "", artist: "", artwork_url: "", preview_url: "", spotify_url: "" });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/admin/events/${eventId}/songs`, {
        title: form.title,
        artist: form.artist,
        artwork_url: form.artwork_url || null,
        preview_url: form.preview_url || null,
        spotify_url: form.spotify_url || null,
      });
      toast.success("Song hinzugefügt");
      onAdded();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Fehler");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogContent data-testid="manual-add-dialog">
      <DialogHeader>
        <DialogTitle>Song manuell hinzufügen</DialogTitle>
        <DialogDescription>Titel & Künstler sind Pflicht. Preview oder Spotify-Link empfohlen.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <Label className="mb-1 block">Titel</Label>
          <Input required value={form.title} onChange={set("title")} data-testid="manual-title-input"/>
        </div>
        <div>
          <Label className="mb-1 block">Künstler</Label>
          <Input required value={form.artist} onChange={set("artist")} data-testid="manual-artist-input"/>
        </div>
        <div>
          <Label className="mb-1 block">Cover-URL</Label>
          <Input value={form.artwork_url} onChange={set("artwork_url")} placeholder="https://..." data-testid="manual-artwork-input"/>
        </div>
        <div>
          <Label className="mb-1 block">Preview-MP3 URL (30 Sek)</Label>
          <Input value={form.preview_url} onChange={set("preview_url")} placeholder="https://...mp3" data-testid="manual-preview-input"/>
        </div>
        <div>
          <Label className="mb-1 block">Spotify-Link (optional)</Label>
          <Input value={form.spotify_url} onChange={set("spotify_url")} placeholder="https://open.spotify.com/..." data-testid="manual-spotify-input"/>
        </div>
        <Button type="submit" disabled={saving} size="lg" className="w-full" data-testid="manual-add-submit-btn">
          {saving ? "Speichere…" : "Hinzufügen"}
        </Button>
      </form>
    </DialogContent>
  );
}
