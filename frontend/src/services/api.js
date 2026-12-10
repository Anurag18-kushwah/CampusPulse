import axios from "axios";
import { fetchAuthSession } from "aws-amplify/auth";
import { appConfig, isCognitoConfigured } from "../config/env";

const publicClient = axios.create({
  baseURL: appConfig.apiBaseUrl || "/",
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

const adminClient = axios.create({
  baseURL: appConfig.apiBaseUrl || "/",
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

adminClient.interceptors.request.use(async (config) => {
  if (!isCognitoConfigured) {
    return config;
  }
  const session = await fetchAuthSession();
  const idToken = session?.tokens?.idToken?.toString();
  if (idToken) {
    config.headers.Authorization = `Bearer ${idToken}`;
  }
  return config;
});

function extractApiError(err, fallbackMessage) {
  if (err?.response?.data) {
    const data = err.response.data;
    if (Array.isArray(data.details) && data.details.length > 0) {
      return data.details.map((d) => d.message).join("; ");
    }
    if (data.error) {
      return data.error;
    }
    if (data.message) {
      return data.message;
    }
  }
  if (err?.message) {
    return err.message;
  }
  return fallbackMessage;
}

export async function submitFeedback(payload) {
  try {
    const res = await publicClient.post("/feedback", payload);
    return res.data;
  } catch (err) {
    throw new Error(extractApiError(err, "Failed to submit feedback"));
  }
}

export async function listFeedback(params = {}) {
  try {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
    );
    const res = await adminClient.get("/feedback", { params: cleanParams });
    return res.data;
  } catch (err) {
    throw new Error(extractApiError(err, "Failed to load feedback records"));
  }
}

export async function getFeedbackById(id) {
  try {
    const res = await adminClient.get(`/feedback/${encodeURIComponent(id)}`);
    return res.data;
  } catch (err) {
    throw new Error(extractApiError(err, "Failed to load feedback details"));
  }
}

export async function updateFeedback(id, payload) {
  try {
    const res = await adminClient.put(`/feedback/${encodeURIComponent(id)}`, payload);
    return res.data;
  } catch (err) {
    throw new Error(extractApiError(err, "Failed to update feedback"));
  }
}

export async function deleteFeedback(id) {
  try {
    const res = await adminClient.delete(`/feedback/${encodeURIComponent(id)}`);
    return res.data;
  } catch (err) {
    throw new Error(extractApiError(err, "Failed to delete feedback"));
  }
}

export async function getAnalytics() {
  try {
    const res = await adminClient.get("/analytics");
    return res.data;
  } catch (err) {
    throw new Error(extractApiError(err, "Failed to load analytics"));
  }
}
