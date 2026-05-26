import React from "react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="relative z-10 border-t border-white/5 mt-20" data-testid="site-footer">
      <div className="mx-auto max-w-7xl px-6 md:px-10 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-zinc-500">
        <p className="font-mono uppercase tracking-[0.25em]">
          © {new Date().getFullYear()} Party-Pilot
        </p>
        <nav className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link to="/impressum" className="hover:text-white transition-colors" data-testid="footer-impressum-link">
            Impressum
          </Link>
          <Link to="/datenschutz" className="hover:text-white transition-colors" data-testid="footer-datenschutz-link">
            Datenschutz
          </Link>
          <Link to="/admin/login" className="hover:text-white transition-colors" data-testid="footer-admin-link">
            Admin-Login
          </Link>
        </nav>
      </div>
    </footer>
  );
}
