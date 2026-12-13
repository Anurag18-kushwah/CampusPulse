import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Eye,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import LoadingSpinner from "../components/LoadingSpinner";
import StarRating from "../components/StarRating";
import { FACULTY_OPTIONS, SUBJECT_OPTIONS } from "../config/env";
import { useToast } from "../context/ToastContext";
import { deleteFeedback, listFeedback, updateFeedback } from "../services/api";

export default function FeedbackManagementPage() {
  const { addToast } = useToast();
  const [items, setItems] = useState([]);
  const [nextToken, setNextToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [faculty, setFaculty] = useState("");
  const [rating, setRating] = useState("");

  // Modals
  const [viewItem, setViewItem] = useState(null);
  const [editItem, setEditItem] = useState(null);
  const [editForm, setEditForm] = useState({ subject: "", faculty: "", rating: 5, comments: "" });
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchFeedback = useCallback(
    async (append = false, token = null) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError("");

      try {
        const res = await listFeedback({
          search: search.trim() || undefined,
          subject: subject || undefined,
          faculty: faculty || undefined,
          rating: rating || undefined,
          limit: 15,
          nextToken: token || undefined,
        });

        setItems((prev) => (append ? [...prev, ...(res.items || [])] : res.items || []));
        setNextToken(res.nextToken || null);
      } catch (err) {
        setError(err.message || "Failed to load feedback records.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [search, subject, faculty, rating]
  );

  useEffect(() => {
    fetchFeedback(false, null);
  }, [fetchFeedback]);

  function openEditModal(item) {
    setEditItem(item);
    setEditForm({
      subject: item.subject,
      faculty: item.faculty,
      rating: item.rating,
      comments: item.comments,
    });
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editItem) return;
    if (editForm.subject.trim().length < 2) {
      addToast("Subject must be at least 2 characters.", "error");
      return;
    }
    if (editForm.faculty.trim().length < 2) {
      addToast("Faculty must be at least 2 characters.", "error");
      return;
    }
    if (Number(editForm.rating) < 1 || Number(editForm.rating) > 5) {
      addToast("Rating must be between 1 and 5.", "error");
      return;
    }
    if (editForm.comments.trim().length < 5) {
      addToast("Comments must be at least 5 characters.", "error");
      return;
    }

    setSavingEdit(true);
    try {
      const res = await updateFeedback(editItem.feedbackId, {
        subject: editForm.subject.trim(),
        faculty: editForm.faculty.trim(),
        rating: Number(editForm.rating),
        comments: editForm.comments.trim(),
      });
      setItems((prev) =>
        prev.map((row) => (row.feedbackId === editItem.feedbackId ? res.feedback : row))
      );
      setEditItem(null);
      addToast("Feedback updated successfully.", "success");
    } catch (err) {
      addToast(err.message || "Failed to update feedback.", "error");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteFeedback(deleteTarget.feedbackId);
      setItems((prev) => prev.filter((row) => row.feedbackId !== deleteTarget.feedbackId));
      setDeleteTarget(null);
      addToast("Feedback record deleted.", "success");
    } catch (err) {
      addToast(err.message || "Failed to delete feedback.", "error");
    } finally {
      setDeleting(false);
    }
  }

  function clearFilters() {
    setSearch("");
    setSubject("");
    setFaculty("");
    setRating("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Feedback Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Search, filter, inspect, update, and remove submitted feedback records
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchFeedback(false, null)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" />
          Reload
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search feedback by subject, faculty, or comment"
            placeholder="Search subject, faculty, or comment..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          aria-label="Filter by subject"
        >
          <option value="">All Subjects</option>
          {SUBJECT_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
          <option value="Campus Library & Labs">Campus Library &amp; Labs</option>
          <option value="Hostel & Cafeteria Facilities">Hostel &amp; Cafeteria Facilities</option>
        </select>

        <select
          value={faculty}
          onChange={(e) => setFaculty(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          aria-label="Filter by faculty"
        >
          <option value="">All Faculty</option>
          {FACULTY_OPTIONS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
          <option value="Campus Administration">Campus Administration</option>
        </select>

        <div className="flex gap-2">
          <select
            value={rating}
            onChange={(e) => setRating(e.target.value)}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            aria-label="Filter by rating"
          >
            <option value="">All Ratings</option>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={r}>
                {r} Star{r > 1 ? "s" : ""}
              </option>
            ))}
          </select>
          {(search || subject || faculty || rating) && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchFeedback(false, null)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Fetching feedback records..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching feedback records"
          description="Try adjusting your search query or filters."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Subject</th>
                  <th className="px-4 py-3.5">Faculty</th>
                  <th className="px-4 py-3.5">Rating</th>
                  <th className="px-4 py-3.5">Comments</th>
                  <th className="px-4 py-3.5">Created</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.feedbackId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-medium text-slate-900">{item.subject}</td>
                    <td className="px-4 py-3.5 text-slate-600">{item.faculty}</td>
                    <td className="px-4 py-3.5">
                      <StarRating value={item.rating} readOnly size="sm" />
                    </td>
                    <td className="max-w-xs truncate px-4 py-3.5 text-slate-600">
                      {item.comments}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewItem(item)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="View details"
                          aria-label={`View feedback for ${item.subject}`}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50"
                          title="Edit feedback"
                          aria-label={`Edit feedback for ${item.subject}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          title="Delete feedback"
                          aria-label={`Delete feedback for ${item.subject}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {nextToken && (
            <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => fetchFeedback(true, nextToken)}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                {loadingMore ? "Loading more..." : "Load More Records"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* View Modal */}
      {viewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 id="view-modal-title" className="text-lg font-semibold text-slate-900">Feedback Details</h3>
              <button
                type="button"
                onClick={() => setViewItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close feedback details modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-400">Feedback ID</dt>
                <dd className="font-mono text-xs text-slate-700">{viewItem.feedbackId}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-400">Subject</dt>
                <dd className="font-medium text-slate-900">{viewItem.subject}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-400">Faculty</dt>
                <dd className="font-medium text-slate-900">{viewItem.faculty}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-400">Rating</dt>
                <dd className="mt-0.5">
                  <StarRating value={viewItem.rating} readOnly size="sm" />
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-400">Comments</dt>
                <dd className="mt-1 rounded-xl bg-slate-50 p-3 text-slate-700">
                  {viewItem.comments}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs text-slate-500">
                <div>
                  <span className="block text-slate-400">Anonymized Student Ref</span>
                  <span className="font-mono">{viewItem.studentId || "anonymous"}</span>
                </div>
                <div>
                  <span className="block text-slate-400">Last Updated</span>
                  <span>{new Date(viewItem.updatedAt).toLocaleString()}</span>
                </div>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 id="edit-modal-title" className="text-lg font-semibold text-slate-900">Update Feedback</h3>
              <button
                type="button"
                onClick={() => setEditItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700"
                aria-label="Close edit feedback modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label htmlFor="edit-subject" className="block text-xs font-semibold text-slate-600">Subject</label>
              <input
                id="edit-subject"
                type="text"
                required
                value={editForm.subject}
                onChange={(e) => setEditForm((p) => ({ ...p, subject: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="edit-faculty" className="block text-xs font-semibold text-slate-600">Faculty</label>
              <input
                id="edit-faculty"
                type="text"
                required
                value={editForm.faculty}
                onChange={(e) => setEditForm((p) => ({ ...p, faculty: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600">Rating</span>
              <div className="mt-1">
                <StarRating
                  value={editForm.rating}
                  onChange={(val) => setEditForm((p) => ({ ...p, rating: val }))}
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-comments" className="block text-xs font-semibold text-slate-600">Comments</label>
              <textarea
                id="edit-comments"
                rows={3}
                required
                value={editForm.comments}
                onChange={(e) => setEditForm((p) => ({ ...p, comments: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditItem(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Feedback Record"
        message={`Are you sure you want to permanently delete the feedback for "${deleteTarget?.subject}"? This action cannot be undone.`}
        confirmLabel="Delete Record"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
