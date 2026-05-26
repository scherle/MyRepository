import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, setAuthToken } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Disc3, Loader2 } from "lucide-react";

export default function AdminVerify() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [state, setState] = useState({ status: "verifying", msg: "" });

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!token) {
        setState({ status: "error", msg: "Kein Token vorhanden." });
        return;
      }
      try {
        const { data } = await api.post("/auth/verify", { token });
        if (!mounted) return;
        setAuthToken(data.token);
        await refresh();
        navigate("/admin", { replace: true });
      } catch (err) {
        if (!mounted) return;
        setState({
          status: "error",
          msg: err?.response?.data?.detail || "Verifizierung fehlgeschlagen.",
        });
      }
    })();
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <div className="glass rounded-3xl p-8 max-w-md w-full text-center" data-testid="verify-panel">
        <Disc3 className="h-8 w-8 text-brand-primary mx-auto mb-4" strokeWidth={2.5} />
        {state.status === "verifying" ? (
          <>
            <Loader2 className="h-6 w-6 animate-spin mx-auto text-brand-secondary mb-4" />
            <h1 className="font-heading text-xl font-bold">Login wird verifiziert…</h1>
          </>
        ) : (
          <>
            <h1 className="font-heading text-xl font-bold mb-2">Login fehlgeschlagen</h1>
            <p className="text-sm text-zinc-400 mb-6">{state.msg}</p>
            <a href="/admin/login" className="text-brand-secondary underline text-sm">
              Zurück zum Login
            </a>
          </>
        )}
      </div>
    </div>
  );
}
