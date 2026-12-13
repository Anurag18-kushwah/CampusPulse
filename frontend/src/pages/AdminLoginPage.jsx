import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, KeyRound, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function AdminLoginPage() {
  const {
    isAuthenticated,
    isCognitoConfigured,
    login,
    completeNewPassword,
    requestPasswordReset,
    confirmPasswordReset,
  } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || "/admin/dashboard";

  const [mode, setMode] = useState("login"); // login | new_password | forgot | confirm_reset
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    if (!username.trim() || !password) {
      setError("Username/email and password are required.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await login(username, password);
      if (res.requiresNewPassword) {
        setMode("new_password");
        addToast("Temporary password detected. Please set a permanent password.", "info");
      } else {
        addToast("Welcome back, Administrator.", "success");
        navigate(redirectTo, { replace: true });
      }
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleNewPassword(e) {
    e.preventDefault();
    setError("");
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    setSubmitting(true);
    try {
      await completeNewPassword(newPassword);
      addToast("Password updated and signed in.", "success");
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || "Failed to set new password.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestReset(e) {
    e.preventDefault();
    setError("");
    if (!username.trim()) {
      setError("Enter your administrator email or username.");
      return;
    }
    setSubmitting(true);
    try {
      await requestPasswordReset(username);
      addToast("Verification code sent to your registered email.", "success");
      setMode("confirm_reset");
    } catch (err) {
      setError(err.message || "Failed to initiate password reset.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmReset(e) {
    e.preventDefault();
    setError("");
    if (!resetCode.trim() || newPassword.length < 8) {
      setError("Verification code and a new password (min 8 chars) are required.");
      return;
    }
    setSubmitting(true);
    try {
      await confirmPasswordReset(username, resetCode, newPassword);
      addToast("Password reset successful. Please sign in.", "success");
      setPassword("");
      setNewPassword("");
      setResetCode("");
      setMode("login");
    } catch (err) {
      setError(err.message || "Failed to reset password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            {mode === "login" ? <ShieldCheck className="h-6 w-6" /> : <KeyRound className="h-6 w-6" />}
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {mode === "login" && "Administrator Sign In"}
            {mode === "new_password" && "Set Permanent Password"}
            {mode === "forgot" && "Reset Admin Password"}
            {mode === "confirm_reset" && "Confirm Password Reset"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Secured with Amazon Cognito &amp; Admin Group RBAC
          </p>
        </div>

        {!isCognitoConfigured && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <strong>Cognito Not Configured:</strong> Set{" "}
              <code className="font-mono">VITE_COGNITO_USER_POOL_ID</code> and{" "}
              <code className="font-mono">VITE_COGNITO_USER_POOL_CLIENT_ID</code> in{" "}
              <code className="font-mono">frontend/.env</code> after deploying the SAM stack.
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {mode === "login" && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-username" className="block text-sm font-medium text-slate-700">
                Admin Email or Username
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                placeholder="admin@campus.edu"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>

            <div className="text-right">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setMode("forgot");
                }}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                Forgot password?
              </button>
            </div>
          </form>
        )}

        {mode === "new_password" && (
          <form onSubmit={handleNewPassword} className="space-y-4">
            <div>
              <label htmlFor="new-password" className="block text-sm font-medium text-slate-700">
                New Permanent Password
              </label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                placeholder="Min 8 chars, upper, lower, number, symbol"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? "Updating..." : "Save Password & Sign In"}
            </button>
          </form>
        )}

        {mode === "forgot" && (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <div>
              <label htmlFor="reset-username" className="block text-sm font-medium text-slate-700">
                Admin Email or Username
              </label>
              <input
                id="reset-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? "Sending Code..." : "Send Verification Code"}
            </button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              Back to Sign In
            </button>
          </form>
        )}

        {mode === "confirm_reset" && (
          <form onSubmit={handleConfirmReset} className="space-y-4">
            <div>
              <label htmlFor="reset-code" className="block text-sm font-medium text-slate-700">
                Verification Code
              </label>
              <input
                id="reset-code"
                type="text"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="reset-new-password" className="block text-sm font-medium text-slate-700">
                New Password
              </label>
              <input
                id="reset-new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? "Resetting..." : "Confirm Password Reset"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
