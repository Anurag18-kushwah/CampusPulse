import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, LogOut } from "lucide-react";
import LoadingSpinner from "../components/LoadingSpinner";
import { useAuth } from "../context/AuthContext";

export default function LogoutPage() {
  const { logout } = useAuth();
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    logout().finally(() => {
      if (active) {
        setDone(true);
      }
    });
    return () => {
      active = false;
    };
  }, [logout]);

  if (!done) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingSpinner label="Signing out safely..." />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">You Have Been Signed Out</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your Amazon Cognito administrator session and local tokens have been cleared.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            to="/admin/login"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <LogOut className="h-4 w-4" />
            Sign In Again
          </Link>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
