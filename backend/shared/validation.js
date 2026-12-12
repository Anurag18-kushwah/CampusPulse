import { z } from "zod";
import { DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT, MAX_RATING, MIN_RATING } from "./constants.js";
import { sanitizeText } from "./sanitize.js";

const sanitizedString = (minLen, maxLen, fieldLabel) =>
  z.preprocess(
    (val) => (typeof val === "string" ? sanitizeText(val) : val),
    z
      .string({
        error: (issue) =>
          issue.input === undefined ? `${fieldLabel} is required` : `${fieldLabel} must be a string`,
      })
      .min(minLen, `${fieldLabel} must be at least ${minLen} characters`)
      .max(maxLen, `${fieldLabel} must be at most ${maxLen} characters`)
  );

export const createFeedbackSchema = z.object({
  subject: sanitizedString(2, 120, "Subject"),
  faculty: sanitizedString(2, 120, "Faculty"),
  rating: z
    .number({
      error: (issue) =>
        issue.input === undefined ? "Rating is required" : "Rating must be a number",
    })
    .int("Rating must be a whole number")
    .min(MIN_RATING, `Rating must be at least ${MIN_RATING}`)
    .max(MAX_RATING, `Rating must be at most ${MAX_RATING}`),
  comments: sanitizedString(5, 1000, "Comments"),
  studentId: z
    .preprocess((val) => (typeof val === "string" ? sanitizeText(val) : val), z.string().max(64))
    .optional(),
});

export const updateFeedbackSchema = z
  .object({
    subject: sanitizedString(2, 120, "Subject").optional(),
    faculty: sanitizedString(2, 120, "Faculty").optional(),
    rating: z
      .number({ error: "Rating must be a number" })
      .int("Rating must be a whole number")
      .min(MIN_RATING, `Rating must be at least ${MIN_RATING}`)
      .max(MAX_RATING, `Rating must be at most ${MAX_RATING}`)
      .optional(),
    comments: sanitizedString(5, 1000, "Comments").optional(),
  })
  .refine(
    (data) =>
      data.subject !== undefined ||
      data.faculty !== undefined ||
      data.rating !== undefined ||
      data.comments !== undefined,
    { message: "At least one updatable field (subject, faculty, rating, comments) is required" }
  );

export const feedbackIdSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined ? "Feedback ID is required" : "Feedback ID must be a string",
  })
  .uuid("Feedback ID must be a valid UUID");

export const listFeedbackQuerySchema = z.object({
  subject: z.preprocess((v) => (typeof v === "string" ? sanitizeText(v) || undefined : undefined), z.string().max(120).optional()),
  faculty: z.preprocess((v) => (typeof v === "string" ? sanitizeText(v) || undefined : undefined), z.string().max(120).optional()),
  search: z.preprocess((v) => (typeof v === "string" ? sanitizeText(v) || undefined : undefined), z.string().max(120).optional()),
  rating: z
    .preprocess(
      (v) => (v === undefined || v === "" ? undefined : Number(v)),
      z.number().int().min(MIN_RATING).max(MAX_RATING).optional()
    ),
  limit: z
    .preprocess(
      (v) => (v === undefined || v === "" ? DEFAULT_PAGE_LIMIT : Number(v)),
      z.number().int().min(1).max(MAX_PAGE_LIMIT)
    )
    .default(DEFAULT_PAGE_LIMIT),
  nextToken: z.string().max(1024).optional(),
});

export function parseJsonBody(event) {
  if (!event || event.body === undefined || event.body === null || event.body === "") {
    throw new BadRequestError("Request body is required");
  }
  if (typeof event.body === "object") {
    return event.body;
  }
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body;
    return JSON.parse(raw);
  } catch {
    throw new BadRequestError("Invalid JSON request body");
  }
}

export class BadRequestError extends Error {
  constructor(message, details) {
    super(message);
    this.name = "BadRequestError";
    this.statusCode = 400;
    this.details = details;
  }
}
