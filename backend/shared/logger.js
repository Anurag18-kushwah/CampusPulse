const REDACTED_KEYS = new Set([
  "authorization",
  "password",
  "token",
  "idtoken",
  "accesstoken",
  "refreshtoken",
  "comments",
  "studentid",
  "secret",
]);

function redactObject(obj) {
  if (!obj || typeof obj !== "object") {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => redactObject(item));
  }
  const clean = {};
  for (const [key, value] of Object.entries(obj)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      clean[key] = "[REDACTED]";
    } else if (value && typeof value === "object") {
      clean[key] = redactObject(value);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

export function logInfo(action, meta = {}) {
  console.log(
    JSON.stringify({
      level: "INFO",
      timestamp: new Date().toISOString(),
      action,
      functionVersion: process.env.AWS_LAMBDA_FUNCTION_VERSION || "$LATEST",
      ...redactObject(meta),
    })
  );
}

export function logWarn(action, meta = {}) {
  console.warn(
    JSON.stringify({
      level: "WARN",
      timestamp: new Date().toISOString(),
      action,
      functionVersion: process.env.AWS_LAMBDA_FUNCTION_VERSION || "$LATEST",
      ...redactObject(meta),
    })
  );
}

export function logError(action, err, meta = {}) {
  console.error(
    JSON.stringify({
      level: "ERROR",
      timestamp: new Date().toISOString(),
      action,
      functionVersion: process.env.AWS_LAMBDA_FUNCTION_VERSION || "$LATEST",
      errorName: err?.name || "Error",
      errorMessage: err?.message || "Unexpected error",
      ...redactObject(meta),
    })
  );
}
