// src/services/api.js
const BASE = "http://localhost:8000";

// ── Smart error classifier ────────────────────────────────────────
// Maps raw backend / network errors → user-friendly messages.
// Always console.error the real error for debugging.
export const friendlyError = (e, context = "request") => {
  console.error(`[V2V] ${context} error:`, e);

  // Network / server unreachable
  if (e instanceof TypeError && e.message?.includes("fetch")) {
    return "Unable to reach the server. Please check if the backend is running.";
  }
  if (e.message?.toLowerCase().includes("failed to fetch") || e.message?.toLowerCase().includes("networkerror")) {
    return "Network error — please check your connection and try again.";
  }

  // HTTP status-based messages
  const status = e.status || e.statusCode;
  if (status === 400) return "The request couldn't be processed. Try rephrasing your query.";
  if (status === 404) return "Session not found — it may have expired. Please re-upload your file.";
  if (status === 413) return "The file is too large for the server to process.";
  if (status === 422) return "Something was off with that request. Try rephrasing your question.";
  if (status === 429) return "Too many requests — please wait a moment and try again.";
  if (status === 500) return "Something went wrong on the server. Please try again shortly.";
  if (status === 502 || status === 503) return "The server is temporarily unavailable. Please try again in a moment.";
  if (status >= 500)  return "Server error — please try again later.";

  // Timeout
  if (e.message?.toLowerCase().includes("timeout")) {
    return "The request timed out. Your data might be too large — try a simpler query.";
  }

  // Fallback — generic friendly message per context
  const ctxMap = {
    upload:  "Upload failed. Please try again with a different file.",
    connect: "Could not connect to the database. Please verify the connection URL.",
    query:   "Couldn't process your query right now. Please try again.",
    export:  "Export failed. Please try again.",
    addFile: "Couldn't add the file to this session. Please try again.",
  };
  return ctxMap[context] || "Something went wrong. Please try again.";
};

// ── 1. Upload file (CSV / XLSX / SQLite / DB) ─────────────────────
// Pass sessionId to append a file to an existing session instead of creating a new one.
export const uploadFile = async (file, sessionId = null) => {
  const form = new FormData();
  form.append("file", file);
  if (sessionId) form.append("session_id", sessionId);
  const res = await fetch(`${BASE}/api/upload/`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || "Upload failed");
  }
  return res.json();
  // returns: { session_id, filename, uploaded_files, schema, db_type, message }
};

// ── 2. Connect remote DB (PostgreSQL / MySQL / MongoDB) ───────────
export const connectRemote = async (url) => {
  const res = await fetch(`${BASE}/api/upload/remote`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || "Remote connection failed");
  }
  return res.json();
  // returns: { session_id, db_type, schema, message }
};

// ── 3. Fetch schema for existing session ──────────────────────────
export const getSchema = async (sessionId) => {
  const res = await fetch(`${BASE}/api/upload/${sessionId}/schema`);
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || "Schema fetch failed");
  }
  return res.json();
  // returns: { session_id, db_type, schema }
};

// ── 4. Delete session ─────────────────────────────────────────────
export const deleteSession = async (sessionId) => {
  const res = await fetch(`${BASE}/api/upload/${sessionId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || "Delete failed");
  }
  return res.json();
  // returns: { message }
};

// ── 5. Send query ─────────────────────────────────────────────────
export const sendQuery = async (sessionId, query) => {
  const res = await fetch(`${BASE}/api/chat/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId, query }),
  });
  if (!res.ok) {
    const err = await res.json();
    const error = new Error(err.detail || "Query failed");
    error.status = res.status;   // attach HTTP status so callers can check it
    throw error;
  }
  return res.json();
  // returns: { session_id, query, tool, chart_type, insight,
  //            columns?, data?, sql?, code?,
  //            historical?, predicted?, target_column?, model_used? }
};

// ── 6. Get chat history for session ──────────────────────────────
export const getHistory = async (sessionId) => {
  const res = await fetch(`${BASE}/api/chat/history/${sessionId}`);
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || "History fetch failed");
  }
  return res.json();
  // returns: { session_id, history: [{ query, tool, chart_type, insight }] }
};

// ── 7. Export data as CSV or JSON ─────────────────────────────────
export const exportData = async (sessionId, data, filename, format) => {
  const res = await fetch(`${BASE}/api/chat/export`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: sessionId, data, filename, format }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || "Export failed");
  }
  // Response is a file blob — trigger download
  const blob = await res.blob();
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `${filename}.${format}`;
  a.click();
  URL.revokeObjectURL(url);
};