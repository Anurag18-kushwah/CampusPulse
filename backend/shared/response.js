import { ALLOWED_ORIGINS } from "./constants.js";

export function buildCorsHeaders() {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS,
    "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Amz-Date,X-Api-Key,X-Amz-Security-Token",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Content-Type": "application/json",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  };
}

export function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: buildCorsHeaders(),
    body: JSON.stringify(body),
  };
}

export function successResponse(statusCode, data, message) {
  const payload = message ? { message, ...data } : data;
  return jsonResponse(statusCode, payload);
}

export function errorResponse(statusCode, error, details) {
  const payload = {
    error,
    ...(details ? { details } : {}),
  };
  return jsonResponse(statusCode, payload);
}
