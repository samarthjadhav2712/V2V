// src/AppContext.jsx
import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { saveSession, loadSession, saveMessage, loadMessages, wipeSession, getAllSessions, getMessageCount, getLastUserQuery } from "./services/chatStorage";

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const [sessionId,      setSessionId]      = useState(null);
  const [schema,         setSchema]         = useState(null);
  const [dbType,         setDbType]         = useState(null);
  const [filename,       setFilename]       = useState(null);
  const [messages,       setMessages]       = useState([]);
  const [loading,        setLoading]        = useState(false);
  const [toast,          setToast]          = useState(null);
  const [allSessions,    setAllSessions]    = useState([]);

  // ── Toast helper ────────────────────────────────────────────────
  const showToast = useCallback((text, type = "error") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  // ── Load all sessions + active session on mount ──────────────────
  useEffect(() => {
    getAllSessions().then(setAllSessions);
    const stored = localStorage.getItem("v2v_active_session");
    if (!stored) return;
    loadSession(stored).then(async (sess) => {
      if (!sess) return;
      setSessionId(sess.session_id);
      setSchema(sess.schema);
      setDbType(sess.db_type);
      setFilename(sess.filename);
      // load messages from IndexedDB
      const msgs = await loadMessages(sess.session_id);
      setMessages(msgs);
    });
  }, []);

  // ── Called after a successful upload or remote connect ──────────
  const initSession = useCallback(async (sessionData) => {
    // sessionData = { session_id, schema, db_type, filename }
    setSessionId(sessionData.session_id);
    setSchema(sessionData.schema);
    setDbType(sessionData.db_type);
    setFilename(sessionData.filename || sessionData.session_id);
    setMessages([]);

    // persist session so it survives refresh
    await saveSession({
      session_id: sessionData.session_id,
      schema:     sessionData.schema,
      db_type:    sessionData.db_type,
      filename:   sessionData.filename || sessionData.session_id,
    });
    localStorage.setItem("v2v_active_session", sessionData.session_id);
    getAllSessions().then(setAllSessions);
  }, []);

  // ── Called after appending a file to the current session ─────────
  const appendToSession = useCallback(async (sessionData) => {
    // sessionData = { session_id, schema, db_type, uploaded_files, filename }
    // Updates schema + filename without clearing messages
    setSchema(sessionData.schema);
    if (sessionData.filename) setFilename(sessionData.filename);

    // persist updated session to IndexedDB (schema changed, messages untouched)
    await saveSession({
      session_id: sessionData.session_id,
      schema:     sessionData.schema,
      db_type:    sessionData.db_type || dbType,
      filename:   sessionData.filename || filename,
    });
    getAllSessions().then(setAllSessions);
  }, [dbType, filename]);

  // ── Add a message to state + IndexedDB ──────────────────────────
  const addMessage = useCallback(async (msg) => {
    const withId = { ...msg, id: msg.id || Date.now() };
    setMessages((prev) => [...prev, withId]);
    if (sessionId) {
      await saveMessage(sessionId, withId);
    }
  }, [sessionId]);

  // ── Deactivate current session (keeps data in IndexedDB for history) ────
  const deactivateSession = useCallback(async () => {
    localStorage.removeItem("v2v_active_session");
    setSessionId(null);
    setSchema(null);
    setDbType(null);
    setFilename(null);
    setMessages([]);
  }, []);

  // ── Clear session — permanently wipes from IndexedDB (delete button) ──
  const clearSession = useCallback(async () => {
    if (sessionId) {
      await wipeSession(sessionId);
      localStorage.removeItem("v2v_active_session");
    }
    setSessionId(null);
    setSchema(null);
    setDbType(null);
    setFilename(null);
    setMessages([]);
    getAllSessions().then(setAllSessions);
  }, [sessionId]);

  // ── Switch to any past session from the sidebar ──────────────────
  const switchSession = useCallback(async (sess) => {
    const msgs = await loadMessages(sess.session_id);
    setSessionId(sess.session_id);
    setSchema(sess.schema);
    setDbType(sess.db_type);
    setFilename(sess.filename);
    setMessages(msgs);
    localStorage.setItem("v2v_active_session", sess.session_id);
  }, []);

  // ── Delete any session by id (active or not) ─────────────────────
  const deleteSessionById = useCallback(async (id) => {
    await wipeSession(id);
    if (id === sessionId) {
      setSessionId(null);
      setSchema(null);
      setDbType(null);
      setFilename(null);
      setMessages([]);
      localStorage.removeItem("v2v_active_session");
    }
    getAllSessions().then(setAllSessions);
  }, [sessionId]);

  return (
    <AppContext.Provider value={{
      sessionId, schema, dbType, filename,
      messages, setMessages,
      loading, setLoading,
      toast, showToast,
      initSession, appendToSession, addMessage, clearSession, deactivateSession,
      allSessions, switchSession, deleteSessionById,
      getMessageCount, getLastUserQuery,
    }}>
      {children}
      {/* Global Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -20, x: "-50%" }}
            transition={{ duration: 0.25 }}
            className={`fixed top-5 left-1/2 z-[100] px-5 py-3 rounded-xl text-sm font-semibold shadow-xl max-w-[90vw] text-center
              ${toast.type === "error"   ? "bg-red-600 text-white" : ""}
              ${toast.type === "success" ? "bg-green-600 text-white" : ""}
              ${toast.type === "info"    ? "bg-blue-600 text-white" : ""}
            `}>
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </AppContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
};