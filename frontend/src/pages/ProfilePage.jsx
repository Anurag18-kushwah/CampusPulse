import { useState } from "react";
import { KeyRound, ShieldCheck, UserCircle2 } from "lucide-react";
import { appConfig } from "../config/env";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function ProfilePage() {
  const { user, changePassword } = useAuth();
  const { addToast } = useToast();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleChangePassword(e) {
    e.preventDefault();
    if (!oldPassword || newPassword.length < 8) {
      addToast("Please enter current password and a new password (min 8 chars).", "error");
      return;
    }
    setSaving(true);
    try {
      await changePassword(oldPassword, newPassword);
      setOldPassword("");
      setNewPassword("");
      addToast("Password updated successfully.", "success");
    } catch (err) {
      addToast(err.message || "Failed to update password.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Administrator Profile</h1>
        <p className="mt-1 text-sm text-slate-500">
          Cognito identity details, group membership, and password security
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <UserCircle2 className="h-8 w-8" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {user?.email || user?.username}
            </h2>
            <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Groups: {user?.groups?.join(", ") || "Admin"}
            </div>
          </div>
        </div>

        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-slate-400">Cognito Username</dt>
            <dd className="mt-0.5 font-mono text-xs text-slate-800">{user?.username}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-400">Subject ID (sub)</dt>
            <dd className="mt-0.5 font-mono text-xs text-slate-800">{user?.userId}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-400">AWS Region</dt>
            <dd className="mt-0.5 text-slate-800">{appConfig.awsRegion}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-400">Session Expires</dt>
            <dd className="mt-0.5 text-slate-800">
              {user?.tokenExpiresAt ? new Date(user.tokenExpiresAt).toLocaleString() : "—"}
            </dd>
          </div>
        </dl>
      </div>

      <form
        onSubmit={handleChangePassword}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">Change Password</h2>
        </div>

        <div>
          <label htmlFor="old-pw" className="block text-xs font-semibold text-slate-600">
            Current Password
          </label>
          <input
            id="old-pw"
            type="password"
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="new-pw" className="block text-xs font-semibold text-slate-600">
            New Password
          </label>
          <input
            id="new-pw"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}
