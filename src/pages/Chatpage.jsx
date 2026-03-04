import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart2, MessageSquare, BookOpen, FileText, Database,
  Bot, Plus, Mic, MicOff, Paperclip, Send, ChevronDown,
  TrendingUp, Table, Download, Trash2, Settings, HelpCircle,
  Zap, X, ChevronRight, LayoutDashboard, History, Star,
  AlertCircle, ToggleLeft, ToggleRight, Eye, Code2,User
} from "lucide-react";
import { Bar, Line } from "react-chartjs-2";
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  LineElement, PointElement, Title, Tooltip, Legend, Filler,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, Filler);

// ── Dummy Data ────────────────────────────────────────────────────
const DUMMY_SCHEMA = {
  name: "sales_data_sample",
  rows: 2823,
  columns: [
    { name: "ORDERNUMBER", type: "INTEGER" },
    { name: "ORDERDATE", type: "TEXT" },
    { name: "SALES", type: "REAL" },
    { name: "COUNTRY", type: "TEXT" },
    { name: "QUANTITYORDERED", type: "INTEGER" },
    { name: "STATUS", type: "TEXT" },
  ],
};

const barChartData = {
  labels: ["USA", "France", "Australia", "UK", "Spain", "Germany"],
  datasets: [{
    data: [3627, 1110, 630, 478, 342, 290],
    backgroundColor: ["#3b82f6","#6366f1","#8b5cf6","#06b6d4","#10b981","#f59e0b"],
    borderRadius: 6,
    borderSkipped: false,
  }],
};

const lineChartData = {
  labels: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],
  datasets: [{
    label: "Revenue",
    data: [42000,55000,48000,70000,65000,80000,74000,90000,85000,95000,88000,110000],
    borderColor: "#3b82f6",
    backgroundColor: "rgba(59,130,246,0.08)",
    tension: 0.4,
    fill: true,
    pointBackgroundColor: "#3b82f6",
    pointRadius: 4,
    pointHoverRadius: 6,
  }],
};

const forecastData = {
  labels: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec","Jan+","Feb+","Mar+"],
  datasets: [
    {
      label: "Historical",
      data: [42,55,48,70,65,80,74,90,85,95,88,110,null,null,null],
      borderColor: "#3b82f6",
      tension: 0.4,
      pointRadius: 3,
      borderWidth: 2,
    },
    {
      label: "Forecast",
      data: [null,null,null,null,null,null,null,null,null,null,null,110,122,135,148],
      borderColor: "#f97316",
      borderDash: [6,3],
      tension: 0.4,
      pointRadius: 3,
      borderWidth: 2,
    },
  ],
};

const chartOpts = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: "#1e293b",
      titleColor: "#94a3b8",
      bodyColor: "#f1f5f9",
      padding: 10,
      cornerRadius: 8,
    },
  },
  scales: {
    x: { grid: { display: false }, ticks: { color: "#64748b", font: { size: 11 } } },
    y: { grid: { color: "#1e293b" }, ticks: { color: "#64748b", font: { size: 11 } } },
  },
};

// ── Dummy chat history ────────────────────────────────────────────
const INITIAL_MESSAGES = [
  {
    id: 1,
    role: "user",
    text: "Show me total sales by country for 2024",
  },
  {
    id: 2,
    role: "assistant",
    text: "Here's the sales breakdown by country. The USA dominates with $3.6M in total sales, followed by France at $1.1M.",
    chart_type: "bar",
    tool: "visualization",
    insight: "USA accounts for 55% of total global revenue. Consider expanding operations in underperforming regions like Germany.",
    sql: "SELECT COUNTRY, SUM(SALES) as total_sales FROM sales_data GROUP BY COUNTRY ORDER BY total_sales DESC",
  },
  {
    id: 3,
    role: "user",
    text: "Show monthly revenue trend for 2024",
  },
  {
    id: 4,
    role: "assistant",
    text: "Monthly revenue has been on an upward trajectory throughout 2024, peaking in December at $110K.",
    chart_type: "line",
    tool: "visualization",
    insight: "Revenue grew 162% from January to December 2024. Q4 showed the strongest performance with consistent month-over-month growth.",
    sql: "SELECT strftime('%Y-%m', ORDERDATE) as month, SUM(SALES) as total_sales FROM sales_data GROUP BY month ORDER BY month",
  },
];

// ── KPI Card ──────────────────────────────────────────────────────
const KPICard = ({ value, label }) => (
  <div className="bg-gray-800/60 border border-gray-700 rounded-2xl p-8 text-center w-64 mx-auto">
    <p className="text-5xl font-extrabold text-white mb-2" style={{ fontFamily: "'Sora', sans-serif" }}>
      {Number(value).toLocaleString()}
    </p>
    <p className="text-gray-400 text-sm font-medium">{label}</p>
  </div>
);

// ── Chart Renderer ────────────────────────────────────────────────
const ChartRenderer = ({ msg }) => {
  const [showSQL, setShowSQL] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-gray-800/40 border border-gray-700/60 rounded-2xl overflow-hidden mt-2"
    >
      {/* Chart header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-700/60">
        <div className="flex items-center gap-2">
          {msg.chart_type === "bar" && <BarChart2 size={15} className="text-blue-400" />}
          {msg.chart_type === "line" && <TrendingUp size={15} className="text-blue-400" />}
          {msg.chart_type === "forecast" && <TrendingUp size={15} className="text-orange-400" />}
          {msg.chart_type === "table" && <Table size={15} className="text-green-400" />}
          <span className="text-xs font-semibold text-gray-300 capitalize">{msg.chart_type} chart</span>
          <span className="text-[10px] bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full font-medium">
            {msg.tool}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {msg.sql && (
            <button
              onClick={() => setShowSQL(!showSQL)}
              className="flex items-center gap-1.5 text-[11px] text-gray-500 hover:text-gray-300 transition-colors"
            >
              <Code2 size={12} /> SQL
            </button>
          )}
          <button className="text-gray-500 hover:text-gray-300 transition-colors">
            <Download size={14} />
          </button>
        </div>
      </div>

      {/* SQL panel */}
      <AnimatePresence>
        {showSQL && msg.sql && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-5 py-3 bg-gray-900/60 border-b border-gray-700/60">
              <code className="text-xs text-green-400 font-mono">{msg.sql}</code>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chart body */}
      <div className="p-5">
        {msg.chart_type === "bar" && (
          <div className="h-56">
            <Bar data={barChartData} options={chartOpts} />
          </div>
        )}
        {msg.chart_type === "line" && (
          <div className="h-56">
            <Line data={lineChartData} options={chartOpts} />
          </div>
        )}
        {msg.chart_type === "forecast" && (
          <div className="h-56">
            <Line data={forecastData} options={chartOpts} />
          </div>
        )}
        {msg.chart_type === "kpi" && <KPICard value={6101} label="total_sold" />}

        {/* Insight */}
        {msg.insight && (
          <div className="mt-4 flex gap-2.5 bg-blue-500/10 border border-blue-500/20 rounded-xl px-4 py-3">
            <Zap size={14} className="text-blue-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-200 leading-relaxed">{msg.insight}</p>
          </div>
        )}
      </div>
    </motion.div>
  );
};

// ── Message Bubble ────────────────────────────────────────────────
const MessageBubble = ({ msg }) => {
  if (msg.role === "user") {
    return (
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3 }}
        className="flex justify-end mb-4"
      >
        <div className="flex items-end gap-2.5 max-w-xl">
          <div className="bg-blue-600 text-white px-4 py-2.5 rounded-2xl rounded-br-md text-sm leading-relaxed">
            {msg.text}
          </div>
          <div className="w-7 h-7 rounded-full bg-gray-700 flex items-center justify-center flex-shrink-0 text-xs font-bold text-gray-300">
            U
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
      className="flex gap-2.5 mb-6 max-w-2xl"
    >
      <div className="w-7 h-7 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center flex-shrink-0 mt-1">
        <BarChart2 size={13} className="text-blue-400" />
      </div>
      <div className="flex-1">
        <p className="text-sm text-gray-300 leading-relaxed mb-2">{msg.text}</p>
        {msg.chart_type && <ChartRenderer msg={msg} />}
      </div>
    </motion.div>
  );
};

// ── Waveform animation ────────────────────────────────────────────
const Waveform = () => (
  <div className="flex items-center gap-0.5 h-5">
    {Array.from({ length: 16 }).map((_, i) => (
      <motion.div
        key={i}
        className="w-0.5 bg-blue-400 rounded-full"
        animate={{ height: ["4px", `${8 + Math.random() * 14}px`, "4px"] }}
        transition={{ duration: 0.5 + Math.random() * 0.4, repeat: Infinity, delay: i * 0.05 }}
      />
    ))}
  </div>
);

// ── Sidebar ───────────────────────────────────────────────────────
const Sidebar = ({ predictionMode, setPredictionMode, schemaOpen, setSchemaOpen, sessions, activeSession, setActiveSession }) => (
  <aside className="w-56 bg-gray-950 border-r border-gray-800 flex flex-col h-full flex-shrink-0">
    {/* Logo */}
    <div className="flex items-center gap-2.5 px-4 py-4 border-b border-gray-800">
      <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center">
        <BarChart2 size={15} className="text-white" />
      </div>
      <span className="font-bold text-white text-base" style={{ fontFamily: "'Sora', sans-serif" }}>V2V</span>
    </div>

    {/* User */}
    <div className="flex items-center gap-2.5 px-4 py-3 border-b border-gray-800">
      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-xs font-bold text-white">
        <User></User>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-gray-200 truncate">User</p>
        <p className="text-[10px] text-gray-500">Free plan</p>
      </div>
      <ChevronDown size={13} className="text-gray-600" />
    </div>

    {/* New chat */}
    <div className="px-3 pt-3">
      <button className="w-full flex items-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold px-3 py-2.5 rounded-xl transition-colors">
        <Plus size={14} /> New Chat
      </button>
    </div>

    {/* Prediction toggle */}
    <div className="px-3 pt-3">
      <button
        onClick={() => setPredictionMode(!predictionMode)}
        className={`w-full flex items-center gap-2 text-xs font-semibold px-3 py-2.5 rounded-xl transition-all ${
          predictionMode
            ? "bg-violet-600/20 border border-violet-500/30 text-violet-300"
            : "bg-gray-800/50 border border-gray-700 text-gray-400 hover:text-gray-200"
        }`}
      >
        <TrendingUp size={13} />
        <span className="flex-1 text-left">Prediction Mode</span>
        {predictionMode
          ? <ToggleRight size={16} className="text-violet-400" />
          : <ToggleLeft size={16} className="text-gray-600" />
        }
      </button>
    </div>

    {/* Nav */}
    <nav className="px-3 pt-4 flex flex-col gap-0.5">
      {[
        { icon: <MessageSquare size={14} />, label: "Chats", count: 2 },
        { icon: <BookOpen size={14} />, label: "Notebooks" },
        { icon: <FileText size={14} />, label: "Files" },
        { icon: <Database size={14} />, label: "Data Sources" },
        { icon: <Bot size={14} />, label: "History" },
      ].map((item) => (
        <button key={item.label} className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-gray-400 hover:text-gray-200 hover:bg-gray-800 transition-all text-xs">
          {item.icon}
          <span className="flex-1 text-left">{item.label}</span>
          {item.count && <span className="text-[10px] bg-gray-700 text-gray-400 px-1.5 py-0.5 rounded-full">{item.count}</span>}
        </button>
      ))}
    </nav>

    {/* Sessions */}
    <div className="px-3 pt-4 flex-1 overflow-y-auto">
      <p className="text-[10px] font-bold uppercase tracking-widest text-gray-600 px-2 mb-2">Recent</p>
      {sessions.map((s) => (
        <button
          key={s.id}
          onClick={() => setActiveSession(s.id)}
          className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-all mb-0.5 truncate ${
            activeSession === s.id
              ? "bg-blue-600/20 text-blue-300 border border-blue-500/20"
              : "text-gray-500 hover:text-gray-300 hover:bg-gray-800"
          }`}
        >
          {s.title}
        </button>
      ))}
    </div>

    {/* Schema */}
    <div className="px-3 pb-2">
      <button
        onClick={() => setSchemaOpen(!schemaOpen)}
        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-gray-500 hover:text-gray-300 hover:bg-gray-800 transition-all"
      >
        <Database size={13} />
        <span className="flex-1 text-left truncate">{DUMMY_SCHEMA.name}</span>
        <ChevronRight size={12} className={`transition-transform ${schemaOpen ? "rotate-90" : ""}`} />
      </button>
      <AnimatePresence>
        {schemaOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="pl-4 pr-2 pt-1 pb-2">
              <p className="text-[10px] text-gray-600 mb-1.5">{DUMMY_SCHEMA.rows.toLocaleString()} rows</p>
              {DUMMY_SCHEMA.columns.map((col) => (
                <div key={col.name} className="flex items-center justify-between py-0.5">
                  <span className="text-[10px] text-gray-400 truncate">{col.name}</span>
                  <span className="text-[9px] text-gray-600 font-mono">{col.type}</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>

    {/* Bottom */}
    <div className="px-3 py-3 border-t border-gray-800 flex items-center justify-between">
      <button className="text-gray-600 hover:text-gray-400 transition-colors"><Settings size={15} /></button>
      <button className="text-gray-600 hover:text-gray-400 transition-colors"><HelpCircle size={15} /></button>
    </div>
  </aside>
);

// ── Main ChatPage ─────────────────────────────────────────────────
export default function Chat() {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [predictionMode, setPredictionMode] = useState(false);
  const [schemaOpen, setSchemaOpen] = useState(false);
  const [activeSession, setActiveSession] = useState(1);
  const bottomRef = useRef(null);
  const fileRef = useRef(null);

  const sessions = [
    { id: 1, title: "Sales by country 2024" },
    { id: 2, title: "Monthly revenue trend" },
    { id: 3, title: "Predict Q1 2025 sales" },
  ];

  const QUICK_PROMPTS = predictionMode
    ? ["Forecast next 3 months", "Predict churn rate", "Project inventory needs"]
    : ["Total sales by country", "Monthly revenue trend", "Top 10 customers", "Sales by product line"];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSend = (text) => {
    const query = text || input.trim();
    if (!query) return;
    setInput("");

    const userMsg = { id: Date.now(), role: "user", text: query };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    setTimeout(() => {
      const response = predictionMode
        ? {
            id: Date.now() + 1,
            role: "assistant",
            text: "Based on historical sales data, here's the forecast for the next 3 months using Prophet model.",
            chart_type: "forecast",
            tool: "prediction",
            insight: "Forecast shows a 34% increase in Q1 2025 driven by seasonal demand patterns. Confidence interval widens beyond February.",
          }
        : {
            id: Date.now() + 1,
            role: "assistant",
            text: "Here's the analysis based on your query. The data has been processed and visualized below.",
            chart_type: "bar",
            tool: "visualization",
            insight: "Top 3 countries account for 78% of total revenue. Consider strategic investments in lower-performing markets.",
            sql: `SELECT * FROM sales_data WHERE query = '${query}' LIMIT 100`,
          };

      setMessages((prev) => [...prev, response]);
      setIsLoading(false);
    }, 1400);
  };

  const toggleMic = () => {
    setIsRecording(!isRecording);
    if (!isRecording) {
      setTimeout(() => {
        setIsRecording(false);
        setInput(predictionMode ? "Predict sales for next quarter" : "Show me total sales by country");
      }, 2500);
    }
  };

  const hasMessages = messages.length > 0;

  return (
    <div className="flex h-screen bg-gray-900 text-white overflow-hidden" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      {/* Google font */}
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=DM+Sans:wght@400;500;600&display=swap');`}</style>

      {/* Sidebar */}
      <Sidebar
        predictionMode={predictionMode}
        setPredictionMode={setPredictionMode}
        schemaOpen={schemaOpen}
        setSchemaOpen={setSchemaOpen}
        sessions={sessions}
        activeSession={activeSession}
        setActiveSession={setActiveSession}
      />

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center justify-between px-6 py-3.5 border-b border-gray-800 bg-gray-900/80 backdrop-blur-sm flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-sm font-medium text-gray-300">
              <span className="w-2 h-2 rounded-full bg-green-400 inline-block" />
              Session active
            </div>
            {predictionMode && (
              <motion.span
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="text-xs font-semibold bg-violet-500/20 border border-violet-500/30 text-violet-300 px-3 py-1 rounded-full flex items-center gap-1.5"
              >
                <TrendingUp size={11} /> Prediction Mode
              </motion.span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 border border-gray-700 hover:border-gray-600 px-3 py-1.5 rounded-lg transition-all">
              <Download size={12} /> Export
            </button>
            <button className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-red-400 border border-gray-700 hover:border-red-500/30 px-3 py-1.5 rounded-lg transition-all">
              <Trash2 size={12} /> Clear
            </button>
          </div>
        </header>

        {/* Chat area */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {!hasMessages ? (
            /* Empty state */
            <div className="h-full flex flex-col items-center justify-center text-center">
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
                <div className="w-14 h-14 rounded-2xl bg-blue-600/20 border border-blue-500/20 flex items-center justify-center mb-5 mx-auto">
                  <BarChart2 size={26} className="text-blue-400" />
                </div>
                <h2 className="text-2xl font-bold text-white mb-2" style={{ fontFamily: "'Sora', sans-serif" }}>
                  What do you want to analyze today?
                </h2>
                <p className="text-gray-500 text-sm max-w-sm mx-auto">
                  Ask a question, speak in any language, or choose a quick prompt below.
                </p>
              </motion.div>
            </div>
          ) : (
            /* Messages */
            <div className="max-w-3xl mx-auto">
              <AnimatePresence>
                {messages.map((msg) => (
                  <MessageBubble key={msg.id} msg={msg} />
                ))}
              </AnimatePresence>

              {/* Loading */}
              {isLoading && (
                <motion.div
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex gap-2.5 mb-4"
                >
                  <div className="w-7 h-7 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
                    <BarChart2 size={13} className="text-blue-400" />
                  </div>
                  <div className="bg-gray-800/60 border border-gray-700 rounded-2xl px-4 py-3 flex items-center gap-2">
                    <div className="flex gap-1">
                      {[0,1,2].map(i => (
                        <motion.div
                          key={i}
                          className="w-1.5 h-1.5 rounded-full bg-blue-400"
                          animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
                          transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.2 }}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-gray-500">Analyzing your data...</span>
                  </div>
                </motion.div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Input area */}
        <div className="px-6 pb-6 flex-shrink-0">
          <div className="max-w-3xl mx-auto">
            {/* Quick prompts */}
            <div className="flex flex-wrap gap-2 mb-3">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  onClick={() => handleSend(p)}
                  className="text-xs text-gray-400 border border-gray-700 hover:border-gray-500 hover:text-gray-200 px-3 py-1.5 rounded-full transition-all"
                >
                  {p}
                </button>
              ))}
            </div>

            {/* Input box */}
            <div className={`bg-gray-800/80 border rounded-2xl overflow-hidden transition-all duration-300 ${
              isRecording ? "border-blue-500/60 shadow-lg shadow-blue-500/10" : "border-gray-700 focus-within:border-gray-600"
            }`}>
              {/* Text area */}
              <div className="flex items-center px-4 pt-3 pb-1 gap-3">
                {isRecording ? (
                  <Waveform />
                ) : (
                  <textarea
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                    placeholder={predictionMode ? "Ask for a forecast or prediction..." : "Analyze and visualize patterns in my data..."}
                    className="flex-1 bg-transparent text-sm text-gray-200 placeholder-gray-600 resize-none outline-none leading-relaxed"
                    style={{ minHeight: "28px", maxHeight: "120px" }}
                  />
                )}
              </div>

              {/* Bottom toolbar */}
              <div className="flex items-center justify-between px-4 pb-3 pt-1">
                <div className="flex items-center gap-2">
                  {/* Attach */}
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="text-gray-600 hover:text-gray-300 transition-colors p-1.5 rounded-lg hover:bg-gray-700"
                  >
                    <Paperclip size={15} />
                  </button>
                  <input ref={fileRef} type="file" className="hidden" accept=".csv,.xlsx,.db,.sqlite" />

                  {/* Divider */}
                  <div className="w-px h-4 bg-gray-700" />

                  {/* Chips */}
                  {["Tools","Agent"].map(label => (
                    <button key={label} className="flex items-center gap-1 text-[11px] text-gray-500 hover:text-gray-300 border border-gray-700 hover:border-gray-600 px-2.5 py-1 rounded-lg transition-all">
                      {label} <ChevronDown size={11} />
                    </button>
                  ))}

                  {/* Prediction badge */}
                  {predictionMode && (
                    <span className="text-[11px] bg-violet-500/20 text-violet-400 border border-violet-500/30 px-2.5 py-1 rounded-lg font-medium flex items-center gap-1">
                      <TrendingUp size={10} /> Forecast
                    </span>
                  )}
                </div>

                {/* Right actions */}
                <div className="flex items-center gap-2">
                  {/* Mic */}
                  <motion.button
                    onClick={toggleMic}
                    whileTap={{ scale: 0.9 }}
                    className={`p-2 rounded-xl transition-all ${
                      isRecording
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30"
                        : "text-gray-500 hover:text-gray-300 hover:bg-gray-700"
                    }`}
                  >
                    {isRecording ? <MicOff size={15} /> : <Mic size={15} />}
                  </motion.button>

                  {/* Send */}
                  <motion.button
                    onClick={() => handleSend()}
                    whileTap={{ scale: 0.9 }}
                    disabled={!input.trim() && !isRecording}
                    className={`p-2 rounded-xl transition-all ${
                      input.trim()
                        ? "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20"
                        : "bg-gray-700 text-gray-600 cursor-not-allowed"
                    }`}
                  >
                    <Send size={15} />
                  </motion.button>
                </div>
              </div>
            </div>

            <p className="text-center text-[10px] text-gray-700 mt-2">
              V2V can make mistakes. Always verify important insights.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}