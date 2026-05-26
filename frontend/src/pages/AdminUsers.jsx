import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import AdminShell from "../components/AdminShell";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Trash2, UserPlus, Crown } from "lucide-react";
import { toast } from "../components/ui/sonner";

export default function AdminUsers() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/admin/users");
      setList(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const add = async (e) => {
    e.preventDefault();
    if (!email) return;
    setSaving(true);
    try {
      await api.post("/admin/users", { email });
      toast.success("Admin hinzugefügt");
      setEmail("");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Fehler");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (em) => {
    if (!window.confirm(`${em} entfernen?`)) return;
    try {
      await api.delete(`/admin/users/${encodeURIComponent(em)}`);
      toast.success("Entfernt");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Fehler");
    }
  };

  return (
    <AdminShell active="users">
      <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-brand-secondary mb-2">
        Verwaltung
      </p>
      <h1 className="font-heading text-4xl font-black tracking-tight mb-8">Admin-Benutzer</h1>

      <form onSubmit={add} className="glass rounded-2xl p-6 flex gap-3 items-end mb-8" data-testid="add-admin-form">
        <div className="flex-1">
          <Label className="mb-2 block">E-Mail hinzufügen</Label>
          <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="neuer-admin@bar.de" type="email" data-testid="add-admin-email-input"/>
        </div>
        <Button type="submit" disabled={saving} data-testid="add-admin-btn">
          <UserPlus className="h-4 w-4 mr-2" strokeWidth={2.5} />
          Hinzufügen
        </Button>
      </form>

      {loading ? (
        <p className="text-zinc-400">Lade…</p>
      ) : (
        <div className="space-y-2" data-testid="admin-users-list">
          {list.map((u) => (
            <div key={u.email} className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.02] border border-white/5">
              <div className="flex items-center gap-3">
                {u.is_super_admin && <Crown className="h-4 w-4 text-brand-primary" strokeWidth={2.5}/>}
                <span className="font-mono text-sm">{u.email}</span>
                {u.is_super_admin && (
                  <span className="text-[10px] uppercase tracking-[0.2em] text-brand-primary font-mono">Super-Admin</span>
                )}
              </div>
              {!u.is_super_admin && (
                <Button variant="ghost" size="icon" onClick={() => remove(u.email)} data-testid="remove-admin-btn">
                  <Trash2 className="h-4 w-4 text-brand-error" strokeWidth={2.5}/>
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
