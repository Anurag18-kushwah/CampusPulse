import { CognitoJwtVerifier } from "aws-jwt-verify";
import { ADMIN_GROUP_NAME } from "./constants.js";
import { logWarn } from "./logger.js";

let cachedVerifier = null;
let cachedPoolKey = "";

function getJwtVerifier() {
  const userPoolId = process.env.COGNITO_USER_POOL_ID;
  const clientId = process.env.COGNITO_CLIENT_ID;
  if (!userPoolId || !clientId) {
    return null;
  }
  const key = `${userPoolId}:${clientId}`;
  if (!cachedVerifier || cachedPoolKey !== key) {
    cachedVerifier = CognitoJwtVerifier.create({
      userPoolId,
      tokenUse: null,
      clientId,
    });
    cachedPoolKey = key;
  }
  return cachedVerifier;
}

export function parseCognitoGroups(rawGroups) {
  if (!rawGroups) {
    return [];
  }
  if (Array.isArray(rawGroups)) {
    return rawGroups.map((g) => String(g).trim()).filter(Boolean);
  }
  const text = String(rawGroups).trim();
  if (!text) {
    return [];
  }
  // Handle API Gateway stringified array format e.g. "[Admin, Editors]" or "Admin,Editors"
  const stripped = text.startsWith("[") && text.endsWith("]") ? text.slice(1, -1) : text;
  return stripped
    .split(/[,\s]+/)
    .map((g) => g.replace(/^["']|["']$/g, "").trim())
    .filter(Boolean);
}

function extractBearerToken(headers = {}) {
  const authHeader = headers.Authorization || headers.authorization;
  if (!authHeader || typeof authHeader !== "string") {
    return null;
  }
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export async function authorizeAdmin(event) {
  const claims = event?.requestContext?.authorizer?.claims;

  if (claims && typeof claims === "object" && claims.sub) {
    const groups = parseCognitoGroups(claims["cognito:groups"]);
    if (!groups.includes(ADMIN_GROUP_NAME)) {
      logWarn("auth.forbidden_non_admin", {
        requestId: event?.requestContext?.requestId,
        sub: claims.sub,
      });
      return {
        authorized: false,
        statusCode: 403,
        error: "Forbidden: Administrator privileges required",
      };
    }
    return {
      authorized: true,
      user: {
        sub: claims.sub,
        email: claims.email || "",
        username: claims["cognito:username"] || claims.username || "",
        groups,
      },
    };
  }

  // Fallback verification when API Gateway claims are absent (e.g., direct invoke or local tests)
  const token = extractBearerToken(event?.headers || {});
  if (!token) {
    return {
      authorized: false,
      statusCode: 401,
      error: "Unauthorized: Missing authentication token",
    };
  }

  const verifier = getJwtVerifier();
  if (!verifier) {
    return {
      authorized: false,
      statusCode: 401,
      error: "Unauthorized: Authorizer claims not present",
    };
  }

  try {
    const payload = await verifier.verify(token);
    const groups = parseCognitoGroups(payload["cognito:groups"]);
    if (!groups.includes(ADMIN_GROUP_NAME)) {
      logWarn("auth.forbidden_non_admin_jwt", {
        requestId: event?.requestContext?.requestId,
        sub: payload.sub,
      });
      return {
        authorized: false,
        statusCode: 403,
        error: "Forbidden: Administrator privileges required",
      };
    }
    return {
      authorized: true,
      user: {
        sub: payload.sub,
        email: payload.email || "",
        username: payload["cognito:username"] || payload.username || "",
        groups,
      },
    };
  } catch {
    return {
      authorized: false,
      statusCode: 401,
      error: "Unauthorized: Invalid or expired authentication token",
    };
  }
}
