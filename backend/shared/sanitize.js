import { createHash } from "node:crypto";

const HTML_TAG_REGEX = /<[^>]*>/g;

function stripControlChars(str) {
  let out = "";
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if ((code >= 32 && code !== 127) || code === 9 || code === 10 || code === 13) {
      out += str[i];
    }
  }
  return out;
}

export function sanitizeText(value) {
  if (typeof value !== "string") {
    return "";
  }
  return stripControlChars(value)
    .replace(HTML_TAG_REGEX, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function anonymizeStudentId(rawStudentId) {
  if (!rawStudentId || typeof rawStudentId !== "string") {
    return "anonymous";
  }
  const cleaned = sanitizeText(rawStudentId);
  if (!cleaned) {
    return "anonymous";
  }
  const salt = process.env.ANONYMIZATION_SALT || "campuspulse-v1";
  const digest = createHash("sha256").update(`${salt}:${cleaned}`).digest("hex");
  return `anon_${digest.slice(0, 16)}`;
}
