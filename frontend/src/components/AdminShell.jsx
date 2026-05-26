import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { Button } from "../components/ui/button";
import { Disc3, LogOut, Users, LayoutDashboard, FolderKanban, ChevronDown } from "lucide-react";
import { api } from "../lib/api";

const GROUP_KEY = "chartparty_active_group";

export function useActiveGroup() {
  const [groupId, setGroupId] = useState(() => {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(GROUP_KEY) || null;
  });
  const update = (id) => {
    setGroupId(id);
    if (id) localStorage.setItem(GROUP_KEY, id);
    else localStorage.removeItem(GROUP_KEY);
  };
  return [groupId, update];
}

export default function AdminShell({ children, active }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [groups, setGroups] = useState([]);
  const [activeGroup, setActiveGroup] = useActiveGroup();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get("/admin/groups");
        if (cancelled) return;
        setGroups(data || []);
        if (!activeGroup && data?.length) setActiveGroup(data[0].id);
      } catch (_) {/* silent */}
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = () => { logout(); navigate("/admin/login", { replace: true }); };
  const current = groups.find((g) => g.id === activeGroup) || groups[0];

  return (
    <div className="min-h-screen bg-black relative flex flex-col">
      <div
        className="absolute top-0 left-0 w-[60vw] h-[40vw] rounded-full blur-[180px] opacity-20 -z-0"
        style={{ background: "radial-gradient(circle, #FF107A 0%, transparent 70%)" }}
      />
      <header className="sticky top-0 z-30 glass">
        <div className="mx-auto max-w-7xl px-6 md:px-10 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <Link to="/admin" className="flex items-center gap-2 font-heading text-lg font-black" data-testid="admin-brand">
              <Disc3 className="h-5 w-5 text-brand-primary" strokeWidth={2.5} />
              <span><span className="neon-text-primary">Party-</span>Pilot</span>
              <span className="ml-2 text-[10px] font-mono uppercase tracking-[0.3em] text-brand-secondary">Admin</span>
            </Link>
            <nav className="hidden md:flex items-center gap-2 text-sm">
              <NavLink to="/admin" active={active === "events"} icon={<LayoutDashboard className="h-4 w-4" strokeWidth={2.5} />}>Events</NavLink>
              <NavLink to="/admin/groups" active={active === "groups"} icon={<FolderKanban className="h-4 w-4" strokeWidth={2.5} />}>Gruppen</NavLink>
              {user && (
                <NavLink to="/admin/users" active={active === "users"} icon={<Users className="h-4 w-4" strokeWidth={2.5} />}>Benutzer</NavLink>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            {/* Group switcher */}
            {groups.length > 0 && (
              <div className="relative" data-testid="group-switcher">
                <button
                  className="hidden sm:inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs"
                  onClick={() => setOpen(!open)}
                  data-testid="group-switcher-btn"
                >
                  <FolderKanban className="h-3.5 w-3.5 text-brand-secondary" strokeWidth={2.5}/>
                  <span className="font-mono">{current?.name || "—"}</span>
                  <ChevronDown className="h-3 w-3"/>
                </button>
                {open && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-white/10 bg-black/95 shadow-2xl backdrop-blur-md z-40 py-1" data-testid="group-switcher-menu">
                    {groups.map((g) => (
                      <button
                        key={g.id}
                        onClick={() => { setActiveGroup(g.id); setOpen(false); window.location.reload(); }}
                        className={`block w-full text-left px-4 py-2 text-xs hover:bg-white/5 ${activeGroup === g.id ? "text-brand-primary" : "text-zinc-300"}`}
                      >
                        {g.name}
                      </button>
                    ))}
                    <div className="border-t border-white/5 my-1" />
                    <Link to="/admin/groups" onClick={() => setOpen(false)} className="block px-4 py-2 text-xs text-brand-secondary hover:bg-white/5">
                      Gruppen verwalten →
                    </Link>
                  </div>
                )}
              </div>
            )}
            <span className="hidden sm:block text-xs text-zinc-400 font-mono">{user?.email}</span>
            <Button variant="ghost" size="sm" onClick={handleLogout} data-testid="logout-btn">
              <LogOut className="h-4 w-4 mr-1" strokeWidth={2.5} />
              Logout
            </Button>
          </div>
        </div>
      </header>
      <main className="relative z-10 mx-auto max-w-7xl px-6 md:px-10 py-10 flex-1 w-full">{children}</main>
      <footer className="relative z-10 border-t border-white/5 mt-auto" data-testid="admin-footer">
        <div className="mx-auto max-w-7xl px-6 md:px-10 py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-[11px] text-zinc-500">
          <p className="font-mono uppercase tracking-[0.25em]">© {new Date().getFullYear()} Party-Pilot</p>
          <nav className="flex items-center gap-5">
            <Link to="/impressum" className="hover:text-white transition-colors">Impressum</Link>
            <Link to="/datenschutz" className="hover:text-white transition-colors">Datenschutz</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function NavLink({ to, active, icon, children }) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all ${
        active ? "bg-brand-primary/10 text-brand-primary border border-brand-primary/30" : "text-zinc-400 hover:text-white hover:bg-white/5"
      }`}
    >
      {icon} {children}
    </Link>
  );
}
