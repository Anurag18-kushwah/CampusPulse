import { ZodError } from "zod";
import { logError } from "./logger.js";
import { errorResponse } from "./response.js";
import { BadRequestError } from "./validation.js";

export function handleHandlerError(action, err, requestId) {
  if (err instanceof ZodError) {
    const details = err.errors.map((issue) => ({
      field: issue.path.join(".") || "body",
      message: issue.message,
    }));
    return errorResponse(400, "Validation failed", details);
  }

  if (err instanceof BadRequestError) {
    return errorResponse(400, err.message, err.details);
  }

  if (err?.name === "ConditionalCheckFailedException") {
    return errorResponse(404, "Feedback record not found");
  }

  logError(action, err, { requestId });
  return errorResponse(500, "Internal server error");
}
