// src/services/chatStorage.js
import { openDB } from "idb";

const DB_NAME    = "v2v_chat_db";
const DB_VERSION = 1;

// ── Open / initialise the DB ──────────────────────────────────────
const getDB = () =>
  openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // sessions store — one entry per upload/connect
      if (!db.objectStoreNames.contains("sessions")) {
        db.createObjectStore("sessions", { keyPath: "session_id" });
      }

      // messages store — one entry per chat message
      if (!db.objectStoreNames.contains("messages")) {
        const store = db.createObjectStore("messages", {
          keyPath: "id",
          autoIncrement: true,
        });
        // index so we can query all messages for a given session quickly
        store.createIndex("by_session", "session_id");
      }
    },
  });

// ── Sessions ──────────────────────────────────────────────────────

// Save or update a session (call right after upload/connect)
export const saveSession = async (sessionData) => {
  // sessionData must include session_id
  const db = await getDB();
  await db.put("sessions", {
    ...sessionData,
    created_at: sessionData.created_at || new Date().toISOString(),
  });
};

// Load one session by id
export const loadSession = async (sessionId) => {
  const db = await getDB();
  return db.get("sessions", sessionId);
};

// Load all sessions (for a "recent sessions" list in the sidebar)
export const getAllSessions = async () => {
  const db       = await getDB();
  const sessions = await db.getAll("sessions");
  // newest first
  return sessions.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
};

// Delete a session record
export const removeSession = async (sessionId) => {
  const db = await getDB();
  await db.delete("sessions", sessionId);
};

// ── Messages ──────────────────────────────────────────────────────

// Trim large data arrays before saving so we don't bloat IndexedDB
const trimMessage = (msg) => {
  const MAX_ROWS = 1000;
  const dataLen  = msg.data?.length ?? 0;
  return {
    ...msg,
    data:         dataLen > MAX_ROWS ? msg.data.slice(0, MAX_ROWS) : msg.data,
    data_trimmed: dataLen > MAX_ROWS,
    total_rows:   dataLen,
  };
};

// Save a single message (user or assistant)
export const saveMessage = async (sessionId, message) => {
  const db = await getDB();
  await db.put("messages", {
    ...trimMessage(message),
    session_id: sessionId,
    timestamp:  message.timestamp || new Date().toISOString(),
  });
};

// Load all messages for a session, sorted oldest → newest
export const loadMessages = async (sessionId) => {
  const db   = await getDB();
  const msgs = await db.getAllFromIndex("messages", "by_session", sessionId);
  return msgs.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
};

// Delete all messages for a session
export const clearMessages = async (sessionId) => {
  const db    = await getDB();
  const tx    = db.transaction("messages", "readwrite");
  const index = tx.store.index("by_session");
  let cursor  = await index.openCursor(sessionId);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
};

// ── Full session wipe (clear + delete) ───────────────────────────
export const wipeSession = async (sessionId) => {
  await clearMessages(sessionId);
  await removeSession(sessionId);
};
// ── Session preview helpers ────────────────────────────────
// Number of messages saved for a session
export const getMessageCount = async (sessionId) => {
  const db = await getDB();
  const msgs = await db.getAllFromIndex("messages", "by_session", sessionId);
  return msgs.length;
};

// Text of the most recent user query in a session
export const getLastUserQuery = async (sessionId) => {
  const db = await getDB();
  const msgs = await db.getAllFromIndex("messages", "by_session", sessionId);
  const userMsgs = msgs
    .filter(m => m.role === "user")
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  return userMsgs[0]?.text || null;
};