import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./lib/auth";
import { Toaster } from "./components/ui/sonner";

import LandingPage from "./pages/LandingPage";
import PublicEventPage from "./pages/PublicEventPage";
import AdminLogin from "./pages/AdminLogin";
import AdminVerify from "./pages/AdminVerify";
import AdminDashboard from "./pages/AdminDashboard";
import AdminEventEdit from "./pages/AdminEventEdit";
import AdminAnalytics from "./pages/AdminAnalytics";
import AdminUsers from "./pages/AdminUsers";
import AdminGroups from "./pages/AdminGroups";
import InviteAccept from "./pages/InviteAccept";
import StagePage from "./pages/StagePage";
import Impressum from "./pages/Impressum";
import Datenschutz from "./pages/Datenschutz";

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center text-zinc-400">
        Lade…
      </div>
    );
  if (!user) return <Navigate to="/admin/login" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/e/:slug" element={<PublicEventPage />} />
          <Route path="/impressum" element={<Impressum />} />
          <Route path="/datenschutz" element={<Datenschutz />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/verify" element={<AdminVerify />} />
          <Route
            path="/admin"
            element={
              <Protected>
                <AdminDashboard />
              </Protected>
            }
          />
          <Route
            path="/admin/events/:id"
            element={
              <Protected>
                <AdminEventEdit />
              </Protected>
            }
          />
          <Route
            path="/admin/events/:id/analytics"
            element={
              <Protected>
                <AdminAnalytics />
              </Protected>
            }
          />
          <Route
            path="/admin/events/:id/stage"
            element={
              <Protected>
                <StagePage />
              </Protected>
            }
          />
          <Route
            path="/admin/users"
            element={
              <Protected>
                <AdminUsers />
              </Protected>
            }
          />
          <Route
            path="/admin/groups"
            element={
              <Protected>
                <AdminGroups />
              </Protected>
            }
          />
          <Route path="/admin/invite/:token" element={<InviteAccept />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster />
      </BrowserRouter>
    </AuthProvider>
  );
}
