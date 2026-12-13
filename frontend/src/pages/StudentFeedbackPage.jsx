import { useState } from "react";
import { CheckCircle2, Lock, Send } from "lucide-react";
import StarRating from "../components/StarRating";
import { FACULTY_OPTIONS, SUBJECT_OPTIONS } from "../config/env";
import { useToast } from "../context/ToastContext";
import { submitFeedback } from "../services/api";

const INITIAL_FORM = {
  subject: "",
  customSubject: "",
  faculty: "",
  customFaculty: "",
  rating: 0,
  comments: "",
  studentId: "",
};

export default function StudentFeedbackPage() {
  const { addToast } = useToast();
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState(null);

  const resolvedSubject =
    form.subject === "__other__" ? form.customSubject.trim() : form.subject.trim();
  const resolvedFaculty =
    form.faculty === "__other__" ? form.customFaculty.trim() : form.faculty.trim();

  function validate() {
    const nextErrors = {};
    if (!resolvedSubject || resolvedSubject.length < 2) {
      nextErrors.subject = "Please select or enter a valid subject (min 2 characters).";
    }
    if (!resolvedFaculty || resolvedFaculty.length < 2) {
      nextErrors.faculty = "Please select or enter a faculty member or facility name.";
    }
    if (!form.rating || form.rating < 1 || form.rating > 5) {
      nextErrors.rating = "Please select a rating from 1 to 5 stars.";
    }
    const cleanComments = form.comments.trim();
    if (cleanComments.length < 5) {
      nextErrors.comments = "Please enter at least 5 characters of constructive feedback.";
    } else if (cleanComments.length > 1000) {
      nextErrors.comments = "Comments must be 1000 characters or fewer.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) {
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        subject: resolvedSubject,
        faculty: resolvedFaculty,
        rating: form.rating,
        comments: form.comments.trim(),
        ...(form.studentId.trim() ? { studentId: form.studentId.trim() } : {}),
      };
      const result = await submitFeedback(payload);
      setSubmittedRecord(result.feedback);
      addToast("Thank you! Your feedback has been recorded.", "success");
    } catch (err) {
      addToast(err.message || "Unable to submit feedback.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setForm(INITIAL_FORM);
    setErrors({});
    setSubmittedRecord(null);
  }

  if (submittedRecord) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Feedback Submitted Successfully</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your evaluation has been securely stored in DynamoDB and is ready for academic review.
          </p>

          <div className="mt-6 space-y-2 rounded-xl bg-slate-50 p-4 text-left text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Reference ID</span>
              <span className="font-mono text-xs font-medium text-slate-800">
                {submittedRecord.feedbackId}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Subject</span>
              <span className="font-medium text-slate-800">{submittedRecord.subject}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Faculty / Facility</span>
              <span className="font-medium text-slate-800">{submittedRecord.faculty}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Rating</span>
              <StarRating value={submittedRecord.rating} readOnly size="sm" />
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Submit Another Feedback
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Student Feedback Form</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Share honest feedback about subjects, faculty members, or college facilities. No student
          account or login is required.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        {/* Subject */}
        <div>
          <label htmlFor="subject" className="block text-sm font-semibold text-slate-800">
            Subject or Facility Category <span className="text-rose-500">*</span>
          </label>
          <select
            id="subject"
            value={form.subject}
            onChange={(e) => setForm((prev) => ({ ...prev, subject: e.target.value }))}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            <option value="">Select a subject or campus area...</option>
            {SUBJECT_OPTIONS.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
            <option value="Campus Library & Labs">Campus Library &amp; Labs</option>
            <option value="Hostel & Cafeteria Facilities">Hostel &amp; Cafeteria Facilities</option>
            <option value="__other__">Other (Specify below)</option>
          </select>
          {form.subject === "__other__" && (
            <input
              type="text"
              aria-label="Custom subject or facility name"
              placeholder="Enter subject or facility name"
              value={form.customSubject}
              onChange={(e) => setForm((prev) => ({ ...prev, customSubject: e.target.value }))}
              className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          )}
          {errors.subject && <p role="alert" className="mt-1 text-xs font-medium text-rose-600">{errors.subject}</p>}
        </div>

        {/* Faculty */}
        <div>
          <label htmlFor="faculty" className="block text-sm font-semibold text-slate-800">
            Faculty Member / Coordinator <span className="text-rose-500">*</span>
          </label>
          <select
            id="faculty"
            value={form.faculty}
            onChange={(e) => setForm((prev) => ({ ...prev, faculty: e.target.value }))}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            <option value="">Select faculty member...</option>
            {FACULTY_OPTIONS.map((fac) => (
              <option key={fac} value={fac}>
                {fac}
              </option>
            ))}
            <option value="Campus Administration">Campus Administration</option>
            <option value="__other__">Other (Specify below)</option>
          </select>
          {form.faculty === "__other__" && (
            <input
              type="text"
              aria-label="Custom faculty or department name"
              placeholder="Enter faculty or department name"
              value={form.customFaculty}
              onChange={(e) => setForm((prev) => ({ ...prev, customFaculty: e.target.value }))}
              className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          )}
          {errors.faculty && <p role="alert" className="mt-1 text-xs font-medium text-rose-600">{errors.faculty}</p>}
        </div>

        {/* Rating */}
        <div>
          <span className="block text-sm font-semibold text-slate-800">
            Overall Rating (1 to 5) <span className="text-rose-500">*</span>
          </span>
          <div className="mt-2">
            <StarRating
              value={form.rating}
              onChange={(val) => setForm((prev) => ({ ...prev, rating: val }))}
              size="lg"
            />
          </div>
          {errors.rating && <p role="alert" className="mt-1 text-xs font-medium text-rose-600">{errors.rating}</p>}
        </div>

        {/* Comments */}
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="comments" className="block text-sm font-semibold text-slate-800">
              Detailed Comments <span className="text-rose-500">*</span>
            </label>
            <span className="text-xs text-slate-400">{form.comments.length}/1000</span>
          </div>
          <textarea
            id="comments"
            rows={4}
            maxLength={1000}
            aria-invalid={Boolean(errors.comments)}
            placeholder="Describe teaching clarity, lab resources, course pacing, or facility quality..."
            value={form.comments}
            onChange={(e) => setForm((prev) => ({ ...prev, comments: e.target.value }))}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
          {errors.comments && (
            <p role="alert" className="mt-1 text-xs font-medium text-rose-600">{errors.comments}</p>
          )}
        </div>

        {/* Optional Student ID */}
        <div>
          <label htmlFor="studentId" className="block text-sm font-semibold text-slate-800">
            Student Roll Number <span className="font-normal text-slate-400">(Optional)</span>
          </label>
          <input
            id="studentId"
            type="text"
            maxLength={64}
            placeholder="Leave blank to remain completely anonymous"
            value={form.studentId}
            onChange={(e) => setForm((prev) => ({ ...prev, studentId: e.target.value }))}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5 text-slate-400" />
            If provided, your ID is irreversibly hashed with SHA-256 before storage.
          </p>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {submitting ? "Submitting Feedback..." : "Submit Feedback"}
        </button>
      </form>
    </div>
  );
}
