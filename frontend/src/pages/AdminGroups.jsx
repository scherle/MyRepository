import React, { useEffect, useState } from "react";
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
import { toast } from "../components/ui/sonner";
import { Plus, FolderKanban, UserPlus, Trash2, Crown, Eye, ShieldCheck, Copy, Check } from "lucide-react";

const ROLE_LABEL = {
  owner: { label: "Besitzer", icon: Crown, cls: "text-brand-primary" },
  co_organizer: { label: "Co-Organisator", icon: ShieldCheck, cls: "text-brand-secondary" },
  readonly: { label: "Read-only", icon: Eye, cls: "text-zinc-400" },
};

export default function AdminGroups() {
  const [groups, setGroups] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  // eslint-disable-next-line no-unused-vars
  const [activeGroupId, setActiveGroupId] = useActiveGroup();

  const loadGroups = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/admin/groups");
      setGroups(data || []);
      if (!selected && data?.length) setSelected(data[0].id);
    } catch (_) {
      toast.error("Gruppen konnten nicht geladen werden");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadGroups(); /* eslint-disable-next-line */ }, []);

  return (
    <AdminShell active="groups">
      <div className="flex items-center justify-between mb-10 flex-wrap gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-brand-secondary mb-2">Verwaltung</p>
          <h1 className="font-heading text-4xl font-black tracking-tight">Gruppen & Rollen</h1>
          <p className="text-sm text-zinc-400 mt-2 max-w-xl">
            Lege Gruppen an, lade Mitglieder ein und vergib Rollen. Jede Gruppe hat eigene Events und eine eigene öffentliche Seite.
          </p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button data-testid="new-group-btn">
              <Plus className="h-4 w-4 mr-2" strokeWidth={2.5}/> Neue Gruppe
            </Button>
          </DialogTrigger>
          <CreateGroupDialog onCreated={(g) => { setCreateOpen(false); setSelected(g.id); setActiveGroupId(g.id); loadGroups(); }} />
        </Dialog>
      </div>

      {loading ? (
        <p className="text-zinc-400">Lade Gruppen…</p>
      ) : groups.length === 0 ? (
        <div className="glass rounded-3xl p-16 text-center">
          <FolderKanban className="h-10 w-10 mx-auto text-brand-primary mb-4" strokeWidth={2.5}/>
          <h3 className="font-heading text-xl font-bold mb-2">Noch keine Gruppe</h3>
          <p className="text-sm text-zinc-400 mb-6">Lege deine erste Gruppe an, um Events zu organisieren und Co-Organisator:innen einzuladen.</p>
          <Button onClick={() => setCreateOpen(true)} data-testid="empty-create-group-btn">
            <Plus className="h-4 w-4 mr-2" strokeWidth={2.5}/> Gruppe anlegen
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6" data-testid="groups-layout">
          <aside className="space-y-2">
            {groups.map((g) => (
              <button
                key={g.id}
                onClick={() => { setSelected(g.id); setActiveGroupId(g.id); }}
                className={`w-full text-left rounded-2xl border p-4 transition-colors ${
                  selected === g.id ? "border-brand-primary/50 bg-brand-primary/5" : "border-white/5 bg-white/[0.02] hover:border-white/15"
                }`}
                data-testid="group-list-item"
              >
                <div className="flex items-center gap-2">
                  <FolderKanban className="h-4 w-4 text-brand-secondary" strokeWidth={2.5}/>
                  <p className="font-semibold truncate">{g.name}</p>
                </div>
                <p className="text-[11px] text-zinc-500 font-mono mt-1 truncate">/{g.slug}</p>
              </button>
            ))}
          </aside>

          <main>
            {selected ? <GroupDetailPanel groupId={selected} onChanged={loadGroups}/> : null}
          </main>
        </div>
      )}
    </AdminShell>
  );
}

function CreateGroupDialog({ onCreated }) {
  const [name, setName] = useState("");
  const [pub, setPub] = useState(true);
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post("/admin/groups", { name, public: pub });
      toast.success(`Gruppe „${data.name}" angelegt`);
      onCreated(data);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Anlegen fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  };
  return (
    <DialogContent data-testid="create-group-dialog">
      <DialogHeader>
        <DialogTitle>Neue Gruppe anlegen</DialogTitle>
        <DialogDescription>Du wirst automatisch Besitzer:in und kannst danach Mitglieder einladen.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label className="mb-2 block">Name</Label>
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Café Neon" data-testid="group-name-input"/>
        </div>
        <label className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} className="h-4 w-4 accent-brand-primary" data-testid="group-public-toggle"/>
          <span className="text-sm">Öffentliche Gruppen-Seite (<code className="text-brand-secondary">/g/&lt;slug&gt;</code>)</span>
        </label>
        <Button type="submit" disabled={saving} className="w-full" size="lg" data-testid="group-create-submit-btn">
          {saving ? "Lege an…" : "Gruppe anlegen"}
        </Button>
      </form>
    </DialogContent>
  );
}

function GroupDetailPanel({ groupId, onChanged }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/admin/groups/${groupId}`);
      setDetail(data);
      setName(data.name);
    } catch (_) {
      toast.error("Gruppe konnte nicht geladen werden");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [groupId]);

  const saveName = async () => {
    if (!name.trim() || name === detail.name) { setRenaming(false); return; }
    try {
      await api.put(`/admin/groups/${groupId}`, { name });
      toast.success("Name gespeichert");
      setRenaming(false);
      load();
      onChanged();
    } catch (e) {
      toast.error("Speichern fehlgeschlagen");
    }
  };

  const updateMember = async (email, payload) => {
    try {
      await api.put(`/admin/groups/${groupId}/members/${encodeURIComponent(email)}`, payload);
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Aktion fehlgeschlagen");
    }
  };

  const removeMember = async (email) => {
    if (!window.confirm(`„${email}" wirklich entfernen?`)) return;
    try {
      await api.delete(`/admin/groups/${groupId}/members/${encodeURIComponent(email)}`);
      toast.success("Mitglied entfernt");
      load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Entfernen fehlgeschlagen");
    }
  };

  if (loading || !detail) return <p className="text-zinc-400">Lade Gruppe…</p>;

  const isOwner = detail.my_role === "owner";

  return (
    <div className="rounded-3xl border border-white/5 bg-white/[0.02] p-6 sm:p-8 space-y-8" data-testid="group-detail">
      <div className="flex items-baseline justify-between flex-wrap gap-3">
        <div className="min-w-0">
          {renaming ? (
            <div className="flex items-center gap-2">
              <Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveName()} autoFocus data-testid="group-rename-input"/>
              <Button size="sm" onClick={saveName} data-testid="group-rename-save-btn">Speichern</Button>
              <Button size="sm" variant="ghost" onClick={() => { setName(detail.name); setRenaming(false); }}>Abbrechen</Button>
            </div>
          ) : (
            <h2 className="font-heading text-3xl font-black tracking-tight cursor-pointer" onClick={() => isOwner && setRenaming(true)} data-testid="group-name">
              {detail.name}{isOwner && <span className="text-zinc-600 ml-2 text-sm font-normal">(klicken zum Umbenennen)</span>}
            </h2>
          )}
          <p className="text-[11px] font-mono text-zinc-500 mt-1">/g/{detail.slug} · {detail.public ? "öffentlich" : "privat"}</p>
        </div>
        {isOwner && (
          <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
            <DialogTrigger asChild>
              <Button size="sm" data-testid="invite-member-btn">
                <UserPlus className="h-4 w-4 mr-2" strokeWidth={2.5}/> Mitglied einladen
              </Button>
            </DialogTrigger>
            <InviteDialog groupId={groupId} onInvited={() => { setInviteOpen(false); load(); }}/>
          </Dialog>
        )}
      </div>

      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-brand-secondary mb-3">Sichtbarkeit</p>
        <label className={`flex items-center gap-3 p-3 rounded-xl border bg-black/20 ${isOwner ? "cursor-pointer" : "cursor-not-allowed opacity-70"}`} data-testid="group-public-row">
          <input
            type="checkbox"
            checked={!!detail.public}
            disabled={!isOwner}
            onChange={async (e) => {
              try {
                await api.put(`/admin/groups/${groupId}`, { public: e.target.checked });
                toast.success(e.target.checked ? "Gruppe ist jetzt öffentlich" : "Gruppe ist jetzt privat");
                load();
              } catch (err) {
                toast.error(err?.response?.data?.detail || "Speichern fehlgeschlagen");
              }
            }}
            className="h-4 w-4 accent-brand-primary"
            data-testid="group-public-checkbox"
          />
          <div className="flex-1">
            <p className="text-sm font-semibold">Öffentlich auf der Startseite anzeigen</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Sichtbar unter <code className="text-brand-secondary">/?g={detail.slug}</code> – Gäste können dort die Events der Gruppe sehen.
            </p>
          </div>
        </label>
      </div>

      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-brand-secondary mb-3">Mitglieder ({detail.members.length})</p>
        <div className="space-y-2" data-testid="group-members-list">
          {detail.members.map((m) => {
            const role = ROLE_LABEL[m.role] || ROLE_LABEL.readonly;
            const Icon = role.icon;
            return (
              <div key={m.email} className="flex items-center gap-3 p-3 rounded-xl border border-white/5 bg-black/20" data-testid="group-member-row">
                <Icon className={`h-4 w-4 ${role.cls}`} strokeWidth={2.5}/>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{m.email}</p>
                  <p className="text-[11px] text-zinc-500 font-mono">{role.label} · {m.status === "pending" ? "wartet auf Bestätigung" : "aktiv"}</p>
                </div>
                {isOwner && m.role !== "owner" && (
                  <div className="flex items-center gap-1">
                    {m.status === "pending" && (
                      <Button size="sm" variant="ghost" onClick={() => updateMember(m.email, { status: "active" })} data-testid="approve-member-btn">
                        <Check className="h-3.5 w-3.5 mr-1 text-brand-success" strokeWidth={2.5}/> Bestätigen
                      </Button>
                    )}
                    <select
                      value={m.role}
                      onChange={(e) => updateMember(m.email, { role: e.target.value })}
                      className="text-xs rounded-md bg-black/60 border border-white/10 px-2 py-1"
                      data-testid="role-select"
                    >
                      <option value="co_organizer">Co-Organisator</option>
                      <option value="readonly">Read-only</option>
                    </select>
                    <Button size="icon" variant="ghost" onClick={() => removeMember(m.email)} data-testid="remove-member-btn">
                      <Trash2 className="h-4 w-4 text-brand-error" strokeWidth={2.5}/>
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function InviteDialog({ groupId, onInvited }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("co_organizer");
  const [link, setLink] = useState(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post(`/admin/groups/${groupId}/invites`, {
        email: email || null, role,
      });
      setLink(data.link);
      toast.success(email ? `Einladung für ${email} erstellt` : "Einladungs-Link erstellt");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Einladung fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (_) { /* ignore */ }
  };

  return (
    <DialogContent data-testid="invite-dialog">
      <DialogHeader>
        <DialogTitle>Mitglied einladen</DialogTitle>
        <DialogDescription>
          Mit E-Mail-Adresse: Person tritt sofort bei. Ohne E-Mail: Link zum Teilen, Beitritt muss von dir bestätigt werden.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <Label className="mb-1 block">E-Mail (optional)</Label>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="kollege@beispiel.de" data-testid="invite-email-input"/>
        </div>
        <div>
          <Label className="mb-1 block">Rolle</Label>
          <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full rounded-md bg-black/60 border border-white/10 px-3 py-2 text-sm" data-testid="invite-role-select">
            <option value="co_organizer">Co-Organisator – darf Events anlegen & ändern</option>
            <option value="readonly">Read-only – sieht nur die Auswertungen</option>
          </select>
        </div>
        <Button type="submit" disabled={saving} className="w-full" data-testid="invite-submit-btn">
          {saving ? "Erstelle Einladung…" : "Einladung erstellen"}
        </Button>
      </form>
      {link && (
        <div className="rounded-xl border border-brand-primary/30 bg-brand-primary/5 p-3" data-testid="invite-link-box">
          <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-brand-secondary mb-1">Einladungs-Link</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate text-xs">{link}</code>
            <Button size="sm" variant="ghost" onClick={copy} data-testid="copy-invite-btn">
              {copied ? <Check className="h-3.5 w-3.5 text-brand-success" strokeWidth={2.5}/> : <Copy className="h-3.5 w-3.5" strokeWidth={2.5}/>}
            </Button>
          </div>
          <Button size="sm" className="w-full mt-3" onClick={onInvited} data-testid="invite-done-btn">Fertig</Button>
        </div>
      )}
    </DialogContent>
  );
}
