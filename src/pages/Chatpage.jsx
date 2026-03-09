// src/pages/ChatPage.jsx
import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart2, MessageSquare, Database, Plus, Mic, MicOff,
  Send, ChevronDown, TrendingUp, Download,
  Trash2, Settings, HelpCircle, Zap, ChevronRight,
  Code2, Upload, Link, FileSpreadsheet,
  RefreshCw, AlertCircle, Home, Clock, FilePlus,
} from "lucide-react";
import { Bar, Line, Pie, Doughnut, Scatter, Radar, PolarArea } from "react-chartjs-2";
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  LineElement, PointElement, Title, Tooltip, Legend, Filler,
  ArcElement, RadialLinearScale,
} from "chart.js";
import { useApp }      from "../AppContext";
import { uploadFile, connectRemote, sendQuery, exportData, friendlyError } from "../services/api";
import jsPDF           from "jspdf";
import html2canvas     from "html2canvas";

ChartJS.register(
  CategoryScale, LinearScale, BarElement,
  LineElement, PointElement, Title, Tooltip, Legend, Filler,
  ArcElement, RadialLinearScale
);

// ── Chart.js options (dark) ───────────────────────────────────────
const chartOpts = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: { backgroundColor: "#1e293b", titleColor: "#94a3b8", bodyColor: "#f1f5f9", padding: 10, cornerRadius: 8 },
  },
  scales: {
    x: { grid: { display: false }, ticks: { color: "#64748b", font: { size: 11 } } },
    y: { grid: { color: "#1e293b" }, ticks: { color: "#64748b", font: { size: 11 } } },
  },
};

// ── Build Chart.js dataset from API response ──────────────────────
const COLORS = ["#3b82f6","#6366f1","#8b5cf6","#06b6d4","#10b981","#f59e0b","#ef4444","#ec4899"];

/** Coerce a value to a number. Returns null if it can't be parsed. */
const toNum = (v) => {
  if (v == null) return null;
  if (typeof v === "number") return v;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
};

const buildChartData = (msg) => {
  const type = msg.chart_type;

  // ── Forecast / prediction data shape (historical + predicted arrays) ──
  // The prediction tool always returns {historical, predicted} regardless of chart_type.
  // Backend may label it "line", "forecast", or anything — detect by data shape.
  const isForecastShape = msg.historical?.length || msg.predicted?.length;
  if (type === "forecast" || isForecastShape) {
    if (!msg.historical?.length && !msg.predicted?.length) return null;
    const hl = (msg.historical || []).length;
    return {
      labels: [...(msg.historical||[]).map(r=>r.ds), ...(msg.predicted||[]).map(r=>r.ds)],
      datasets: [
        { label: "Historical", data: [...(msg.historical||[]).map(r=>toNum(r.y)), ...Array((msg.predicted||[]).length).fill(null)], borderColor: "#3b82f6", tension: 0.4, pointRadius: 3, fill: false, borderWidth: 2 },
        { label: "Forecast",   data: [...Array(hl).fill(null), ...(msg.predicted||[]).map(r=>toNum(r.yhat))],       borderColor: "#f97316", borderDash: [6,3], tension: 0.4, pointRadius: 3, fill: false, borderWidth: 2 },
        { label: "95% CI",     data: [...Array(hl).fill(null), ...(msg.predicted||[]).map(r=>toNum(r.yhat_upper))], borderColor: "transparent", backgroundColor: "rgba(249,115,22,0.15)", fill: "+1", tension: 0.4, pointRadius: 0 },
        { label: "lower",      data: [...Array(hl).fill(null), ...(msg.predicted||[]).map(r=>toNum(r.yhat_lower))], borderColor: "transparent", backgroundColor: "transparent", fill: false, tension: 0.4, pointRadius: 0 },
      ],
    };
  }

  // ── Everything else needs columns + data ──
  if (!msg.columns || !msg.data || !msg.data.length) return null;

  // Try to detect which columns are numeric (value columns) vs label columns
  // by sampling actual data — don't just rely on position.
  const labelCol = msg.columns[0];
  const labels   = msg.data.map(r => r[labelCol]);
  let valCols    = msg.columns.slice(1);

  // If there's only 1 column, check if the data rows have extra keys not in columns
  // (backend might return columns: ["month"] but data: [{month: "Jan", total: 100}])
  if (valCols.length === 0) {
    const dataKeys = Object.keys(msg.data[0] || {});
    const extra = dataKeys.filter(k => !msg.columns.includes(k));
    if (extra.length > 0) {
      valCols = extra;
    }
  }

  // Still no value columns — try using the single column as value with index labels
  if (valCols.length === 0) {
    const allNumeric = msg.data.every(r => toNum(r[labelCol]) !== null);
    if (allNumeric && !["kpi","table"].includes(type)) {
      return {
        labels: msg.data.map((_, i) => i + 1),
        datasets: [{ label: labelCol, data: msg.data.map(r => toNum(r[labelCol])), borderColor: COLORS[0], backgroundColor: COLORS[0]+"20", tension: 0.4, fill: true, pointRadius: 4 }],
      };
    }
    return null;
  }

  // ── Bar ───────────────────────────────────────────────────────
  if (type === "bar") return {
    labels,
    datasets: valCols.length === 1
      ? [{ data: msg.data.map(r => toNum(r[valCols[0]])), backgroundColor: COLORS, borderRadius: 6, borderSkipped: false }]
      : valCols.map((col, i) => ({ label: col, data: msg.data.map(r => toNum(r[col])), backgroundColor: COLORS[i % COLORS.length], borderRadius: 6, borderSkipped: false })),
  };

  // ── Line ──────────────────────────────────────────────────────
  if (type === "line") return {
    labels,
    datasets: valCols.map((col, i) => ({
      label: col,
      data: msg.data.map(r => toNum(r[col])),
      borderColor: COLORS[i % COLORS.length],
      backgroundColor: "rgba(59,130,246,0.08)",
      tension: 0.4,
      fill: valCols.length === 1,
      pointBackgroundColor: COLORS[i % COLORS.length],
      pointRadius: valCols.length === 1 ? 4 : 3,
    })),
  };

  // ── Area (line with fill) ─────────────────────────────────────
  if (type === "area") return {
    labels,
    datasets: valCols.map((col, i) => ({
      label: col,
      data: msg.data.map(r => toNum(r[col])),
      borderColor: COLORS[i % COLORS.length],
      backgroundColor: COLORS[i % COLORS.length] + "20",
      tension: 0.4,
      fill: true,
      pointBackgroundColor: COLORS[i % COLORS.length],
      pointRadius: 3,
    })),
  };

  // ── Multiline ─────────────────────────────────────────────────
  if (type === "multiline" || type === "mixed") return {
    labels,
    datasets: valCols.map((col, i) => ({
      label: col,
      data: msg.data.map(r => toNum(r[col])),
      borderColor: COLORS[i % COLORS.length],
      backgroundColor: COLORS[i % COLORS.length] + "30",
      tension: 0.4, fill: false, pointRadius: 3,
    })),
  };

  // ── Scatter ───────────────────────────────────────────────────
  if (type === "scatter") {
    // If labelCol is numeric → single dataset with x=labelCol, y=valCols[0]
    const labelIsNumeric = msg.data.every(r => toNum(r[labelCol]) !== null);
    if (labelIsNumeric) {
      return {
        datasets: [{
          label: `${labelCol} vs ${valCols[0]}`,
          data: msg.data.map(r => ({ x: toNum(r[labelCol]), y: toNum(r[valCols[0]]) })),
          backgroundColor: COLORS[0] + "99",
          borderColor: COLORS[0],
          pointRadius: 4,
        }],
      };
    }
    // labelCol is categorical → one dataset per row (each point gets a color + label)
    return {
      datasets: msg.data.map((r, i) => ({
        label: String(r[labelCol]),
        data: [{ x: toNum(r[valCols[0]]), y: toNum(r[valCols[1] || valCols[0]]) }],
        backgroundColor: COLORS[i % COLORS.length] + "99",
        borderColor: COLORS[i % COLORS.length],
        pointRadius: 6,
      })),
    };
  }

  // ── Bubble ────────────────────────────────────────────────────
  if (type === "bubble") {
    // columns: [label, xCol, yCol, sizeCol]  or  [label, valCol, sizeCol]
    const xCol = valCols[0];
    const yCol = valCols.length >= 2 ? valCols[1] : valCols[0];
    const sizeCol = valCols.length >= 3 ? valCols[2] : (valCols.length >= 2 ? valCols[1] : null);

    // Normalize bubble radius to 8–40 px range
    const rawSizes = sizeCol ? msg.data.map(r => toNum(r[sizeCol]) || 0) : [];
    const maxSize = Math.max(...rawSizes, 1);
    const minSize = Math.min(...rawSizes, 0);
    const scale = (v) => {
      if (!sizeCol) return 15;
      const ratio = maxSize === minSize ? 0.5 : (v - minSize) / (maxSize - minSize);
      return 8 + ratio * 32;  // 8px min, 40px max
    };

    // One dataset per row so each bubble gets its own color + legend label
    return {
      datasets: msg.data.map((r, i) => ({
        label: String(r[labelCol]),
        data: [{
          x: toNum(r[xCol]),
          y: toNum(r[yCol]),
          r: scale(toNum(r[sizeCol]) || 0),
        }],
        backgroundColor: COLORS[i % COLORS.length] + "80",
        borderColor: COLORS[i % COLORS.length],
        borderWidth: 2,
      })),
    };
  }

  // ── Pie ───────────────────────────────────────────────────────
  if (type === "pie") return {
    labels,
    datasets: [{
      data: msg.data.map(r => toNum(r[valCols[0]])),
      backgroundColor: COLORS.concat(Array(Math.max(0, labels.length - COLORS.length)).fill("#475569")).slice(0, labels.length),
      borderWidth: 1, borderColor: "#1e293b",
    }],
  };

  // ── Doughnut ──────────────────────────────────────────────────
  if (type === "doughnut") return {
    labels,
    datasets: [{
      data: msg.data.map(r => toNum(r[valCols[0]])),
      backgroundColor: COLORS.concat(Array(Math.max(0, labels.length - COLORS.length)).fill("#475569")).slice(0, labels.length),
      borderWidth: 1, borderColor: "#1e293b",
    }],
  };

  // ── Radar ─────────────────────────────────────────────────────
  if (type === "radar" || type === "polar_area") return {
    labels,
    datasets: valCols.map((col, i) => ({
      label: col,
      data: msg.data.map(r => toNum(r[col])),
      borderColor: COLORS[i % COLORS.length],
      backgroundColor: COLORS[i % COLORS.length] + "30",
      tension: 0.4, fill: true, pointRadius: 3,
    })),
  };

  // ── Fallback: unknown type → render as bar ────────────────────
  return {
    labels,
    datasets: [{ data: msg.data.map(r => toNum(r[valCols[0]])), backgroundColor: COLORS, borderRadius: 6, borderSkipped: false }],
  };
};

// ── KPI Card ──────────────────────────────────────────────────────
const KPICard = ({ msg }) => {
  const val = msg.data?.[0]?.[msg.columns?.[0]];
  return (
    <div className="flex flex-col items-center justify-center bg-gray-800/60 border border-gray-700 rounded-2xl p-10 w-72 mx-auto">
      <p className="text-6xl font-extrabold text-white mb-3" style={{ fontFamily:"'Sora',sans-serif" }}>
        {typeof val === "number" ? val.toLocaleString() : val}
      </p>
      <p className="text-gray-400 text-sm font-medium uppercase tracking-widest">{msg.columns?.[0]}</p>
    </div>
  );
};

// ── Sortable Data Table ───────────────────────────────────────────
const DataTable = ({ msg }) => {
  const [sortCol, setSortCol] = useState(null);
  const [sortDir, setSortDir] = useState("asc");
  const [page,    setPage]    = useState(0);
  const PG = 10;
  const sorted = [...(msg.data||[])].sort((a,b) => {
    if (!sortCol) return 0;
    const va=a[sortCol], vb=b[sortCol];
    if (typeof va==="number") return sortDir==="asc" ? va-vb : vb-va;
    return sortDir==="asc" ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
  });
  const pages = Math.ceil(sorted.length/PG);
  const paged = sorted.slice(page*PG, (page+1)*PG);
  const toggle = (col) => { if (sortCol===col) setSortDir(d=>d==="asc"?"desc":"asc"); else { setSortCol(col); setSortDir("asc"); } };

  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-gray-700">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-gray-800">
              {(msg.columns||[]).map(col => (
                <th key={col} onClick={()=>toggle(col)} className="px-3 py-2.5 text-left font-semibold text-gray-400 cursor-pointer hover:text-gray-200 transition-colors select-none whitespace-nowrap">
                  {col} {sortCol===col?(sortDir==="asc"?"↑":"↓"):""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.map((row,i) => (
              <tr key={i} className={`border-t border-gray-800 ${i%2===0?"bg-gray-900/40":"bg-gray-900/20"} hover:bg-gray-800/60 transition-colors`}>
                {(msg.columns||[]).map(col => (
                  <td key={col} className={`px-3 py-2 text-gray-300 ${typeof row[col]==="number"?"text-right":""}`}>{row[col]??""}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages>1 && (
        <div className="flex items-center justify-between mt-2 px-1">
          <button onClick={()=>setPage(p=>Math.max(0,p-1))} disabled={page===0} className="text-xs text-gray-500 hover:text-gray-300 disabled:opacity-30">← Prev</button>
          <span className="text-xs text-gray-600">{page+1}/{pages} — {sorted.length} rows</span>
          <button onClick={()=>setPage(p=>Math.min(pages-1,p+1))} disabled={page===pages-1} className="text-xs text-gray-500 hover:text-gray-300 disabled:opacity-30">Next →</button>
        </div>
      )}
    </div>
  );
};

// ── Chart Renderer ────────────────────────────────────────────────
const ChartRenderer = ({ msg }) => {
  const { sessionId, showToast } = useApp();
  const [showSQL, setShowSQL] = useState(false);
  const chartData = buildChartData(msg);
  const legendOpts = { display: true, labels: { color: "#94a3b8", font: { size: 11 }, filter: i => i.text !== "lower" } };

  const handleExport = async (fmt) => {
    if (!msg.data?.length) return;
    try { await exportData(sessionId, msg.data, `query_${msg.id}`, fmt); showToast("Exported!", "success"); }
    catch (e) { showToast(friendlyError(e, "export"), "error"); }
  };

  return (
    <motion.div initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4 }}
      className="bg-gray-800/40 border border-gray-700/60 rounded-2xl overflow-hidden mt-2">

      {/* Card header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700/60">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-gray-300 capitalize">{msg.chart_type} chart</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${msg.tool==="prediction"?"bg-violet-500/20 text-violet-400":"bg-blue-500/20 text-blue-400"}`}>{msg.tool}</span>
          {msg.model_used && <span className="text-[10px] bg-orange-500/20 text-orange-400 px-2 py-0.5 rounded-full">{msg.model_used}</span>}
        </div>
        <div className="flex items-center gap-2">
          {(msg.sql||msg.code) && <button onClick={()=>setShowSQL(!showSQL)} className="flex items-center gap-1 text-[11px] text-gray-500 hover:text-gray-300 transition-colors"><Code2 size={12}/> SQL</button>}
          {msg.data?.length>0 && (
            <div className="relative group">
              <button className="text-gray-500 hover:text-gray-300 transition-colors"><Download size={14}/></button>
              <div className="absolute right-0 top-6 hidden group-hover:flex flex-col bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-xl z-10 min-w-[110px]">
                <button onClick={()=>handleExport("csv")}  className="px-3 py-2 text-xs text-gray-300 hover:bg-gray-700 text-left">Export CSV</button>
                <button onClick={()=>handleExport("json")} className="px-3 py-2 text-xs text-gray-300 hover:bg-gray-700 text-left">Export JSON</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SQL */}
      <AnimatePresence>
        {showSQL && (msg.sql||msg.code) && (
          <motion.div initial={{height:0,opacity:0}} animate={{height:"auto",opacity:1}} exit={{height:0,opacity:0}} className="overflow-hidden">
            <div className="px-4 py-3 bg-gray-900/70 border-b border-gray-700/60">
              <code className="text-xs text-green-400 font-mono whitespace-pre-wrap break-all">{msg.sql||msg.code}</code>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chart */}
      <div className="p-4">
        <div id={`chart-${msg.id}`}>
          {/* KPI — single value card */}
          {msg.chart_type==="kpi" && <KPICard msg={msg}/>}

          {/* Table — sortable data table */}
          {msg.chart_type==="table" && <DataTable msg={msg}/>}

          {/* ── Interactive Chart.js charts ── */}
          {!["kpi","table"].includes(msg.chart_type) && (() => {
            // If buildChartData produced data → render with proper Chart.js component
            if (chartData) {
              const t = msg.chart_type;
              const multiOpts = {...chartOpts, plugins:{...chartOpts.plugins, legend:legendOpts}};
              const pieOpts = {responsive:true, maintainAspectRatio:false, plugins:{legend:{display:true, position:"right", labels:{color:"#94a3b8", font:{size:11}}}}};
              const radarOpts = {responsive:true, maintainAspectRatio:false, scales:{r:{grid:{color:"#1e293b"}, ticks:{color:"#64748b",backdropColor:"transparent"}, pointLabels:{color:"#94a3b8"}}}, plugins:{legend:legendOpts}};

              if (t==="bar")                           return <div className="h-60"><Bar data={chartData} options={chartData.datasets.length>1?multiOpts:chartOpts}/></div>;
              if (t==="line")                          return <div className="h-60"><Line data={chartData} options={chartData.datasets.length>1?multiOpts:chartOpts}/></div>;
              if (t==="area")                          return <div className="h-60"><Line data={chartData} options={chartData.datasets.length>1?multiOpts:chartOpts}/></div>;
              if (t==="multiline"||t==="mixed")        return <div className="h-60"><Line data={chartData} options={multiOpts}/></div>;
              if (t==="forecast")                      return <div className="h-60"><Line data={chartData} options={multiOpts}/></div>;
              if (t==="pie")                           return <div className="h-60 flex justify-center"><Pie data={chartData} options={pieOpts}/></div>;
              if (t==="doughnut")                      return <div className="h-60 flex justify-center"><Doughnut data={chartData} options={pieOpts}/></div>;
              if (t==="scatter"||t==="bubble")         return <div className="h-60"><Scatter data={chartData} options={chartData.datasets.length>1?multiOpts:chartOpts}/></div>;
              if (t==="radar")                         return <div className="h-60"><Radar data={chartData} options={radarOpts}/></div>;
              if (t==="polar_area")                    return <div className="h-60 flex justify-center"><PolarArea data={chartData} options={pieOpts}/></div>;
              // Unknown type but we have chartData → bar fallback
              return <div className="h-60"><Bar data={chartData} options={chartOpts}/></div>;
            }
            // chartData is null → fallback to server-rendered PNG
            if (msg.chart_url) {
              return (
                <div className="flex flex-col items-center">
                  <img src={`http://localhost:8000${msg.chart_url}`} alt={`${msg.chart_type} chart`}
                       className="rounded-xl max-h-80 w-full object-contain" />
                  <span className="text-[10px] text-gray-600 mt-1">Server-rendered chart</span>
                </div>
              );
            }
            return (
              <div className="flex items-center justify-center h-40 text-gray-600 text-xs">
                <AlertCircle size={14} className="mr-2"/> Chart could not be rendered
              </div>
            );
          })()}
        </div>
        {msg.insight && (
          <div className="mt-4 flex gap-2 bg-blue-500/10 border border-blue-500/20 rounded-xl px-4 py-3">
            <Zap size={13} className="text-blue-400 flex-shrink-0 mt-0.5"/>
            <p className="text-xs text-blue-200 leading-relaxed">{msg.insight}</p>
          </div>
        )}
        {msg.data_trimmed && <p className="text-[10px] text-yellow-500 mt-2 text-center">Showing first 1,000 of {msg.total_rows?.toLocaleString()} rows</p>}
      </div>
    </motion.div>
  );
};

// ── Message Bubble ────────────────────────────────────────────────
const MessageBubble = ({ msg }) => {
  if (msg.role==="user") return (
    <motion.div initial={{opacity:0,x:16}} animate={{opacity:1,x:0}} transition={{duration:0.3}} className="flex justify-end mb-4">
      <div className="flex items-end gap-2 max-w-[85%] sm:max-w-xl">
        <div className="bg-blue-600 text-white px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl rounded-br-md text-sm leading-relaxed">{msg.text}</div>
        <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-gray-700 flex items-center justify-center text-[10px] sm:text-xs font-bold text-gray-300 flex-shrink-0">U</div>
      </div>
    </motion.div>
  );
  return (
    <motion.div initial={{opacity:0,x:-16}} animate={{opacity:1,x:0}} transition={{duration:0.3}} className="flex gap-2 sm:gap-2.5 mb-6 max-w-[95%] sm:max-w-2xl">
      <div className="w-7 h-7 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center flex-shrink-0 mt-1">
        <BarChart2 size={13} className="text-blue-400"/>
      </div>
      <div className="flex-1">
        {msg.text && !msg.chart_type && <p className="text-sm text-gray-300 leading-relaxed mb-1">{msg.text}</p>}
        {msg.chart_type && (!msg.data || msg.data.length === 0) && !msg.historical?.length && !msg.predicted?.length ? (
          <div className="flex items-center gap-2.5 bg-gray-800/50 border border-gray-700/60 rounded-xl px-4 py-3 mt-1">
            <Database size={15} className="text-gray-500 flex-shrink-0"/>
            <div>
              <p className="text-sm text-gray-300 font-medium">No data found</p>
              <p className="text-xs text-gray-500 mt-0.5">{msg.insight || "Try rephrasing your query or check if the data exists in your file."}</p>
            </div>
          </div>
        ) : (
          <>
            {msg.text && msg.chart_type && <p className="text-sm text-gray-300 leading-relaxed mb-1">{msg.text}</p>}
            {msg.chart_type && <ChartRenderer msg={msg}/>}
          </>
        )}
        {msg.error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 mt-1">
            <div className="flex gap-2">
              <AlertCircle size={14} className="text-red-400 flex-shrink-0 mt-0.5"/>
              <p className="text-xs text-red-300">{msg.error}</p>
            </div>
            {msg._retryQuery && (
              <button
                onClick={() => {
                  const event = new CustomEvent("v2v:retry", { detail: msg._retryQuery });
                  window.dispatchEvent(event);
                }}
                className="mt-2 ml-5 flex items-center gap-1.5 text-[11px] text-blue-400 hover:text-blue-300 border border-blue-500/30 hover:border-blue-500/50 px-3 py-1.5 rounded-lg transition-all">
                <RefreshCw size={11}/> Retry this query
              </button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};

// ── Waveform ──────────────────────────────────────────────────────
const Waveform = () => (
  <div className="flex items-center gap-0.5 h-5">
    {Array.from({length:18}).map((_,i) => (
      <motion.div key={i} className="w-0.5 bg-blue-400 rounded-full"
        animate={{height:["3px",`${6+Math.random()*14}px`,"3px"]}}
        transition={{duration:0.45+Math.random()*0.35,repeat:Infinity,delay:i*0.05}}/>
    ))}
  </div>
);

// ── Upload Panel ──────────────────────────────────────────────────
const UploadPanel = () => {
  const { initSession, showToast } = useApp();
  const [tab,       setTab]       = useState("file");
  const [remoteURL, setRemoteURL] = useState("");
  const [dragging,  setDragging]  = useState(false);
  const [busy,      setBusy]      = useState(false);
  const fileRef  = useRef(null);
  const navigate = useNavigate();

  const handleFile = async (file) => {
    if (!file) return;
    const ext = "."+file.name.split(".").pop().toLowerCase();
    if (![".csv",".xlsx",".xls",".db",".sqlite",".sqlite3"].includes(ext)) { showToast("Unsupported format. Use CSV, XLSX or SQLite.", "error"); return; }
    if (file.size > 200*1024*1024) { showToast("File too large. Max 200 MB.", "error"); return; }
    try {
      setBusy(true);
      const res = await uploadFile(file);
      await initSession({ ...res, filename: file.name });
      showToast("Uploaded successfully!", "success");
      navigate("/chat");
    } catch(e) { showToast(friendlyError(e, "upload"), "error"); }
    finally { setBusy(false); }
  };

  const handleRemote = async () => {
    if (!remoteURL.trim()) return;
    try {
      setBusy(true);
      const res = await connectRemote(remoteURL.trim());
      await initSession({ ...res, filename: remoteURL });
      showToast("Connected!", "success");
      navigate("/chat");
    } catch(e) { showToast(friendlyError(e, "connect"), "error"); }
    finally { setBusy(false); }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6">
      <motion.div initial={{opacity:0,y:24}} animate={{opacity:1,y:0}} transition={{duration:0.5}} className="w-full max-w-lg">
        <div className="text-center mb-6 sm:mb-8">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-blue-600/20 border border-blue-500/20 flex items-center justify-center mx-auto mb-4">
            <BarChart2 size={24} className="text-blue-400"/>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white mb-1" style={{fontFamily:"'Sora',sans-serif"}}>What do you want to analyze?</h2>
          <p className="text-gray-500 text-xs sm:text-sm">Upload a file or connect your database to get started</p>
        </div>

        {/* Tabs */}
        <div className="flex bg-gray-800/60 rounded-xl p-1 mb-5">
          {[["file","File Upload",<FileSpreadsheet size={15}/>],["remote","Remote DB",<Link size={15}/>]].map(([val,label,icon])=>(
            <button key={val} onClick={()=>setTab(val)}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all ${tab===val?"bg-gray-700 text-white":"text-gray-500 hover:text-gray-300"}`}>
              {icon}{label}
            </button>
          ))}
        </div>

        {/* File tab */}
        {tab==="file" && (
          <div
            onDragOver={e=>{e.preventDefault();setDragging(true)}}
            onDragLeave={()=>setDragging(false)}
            onDrop={e=>{e.preventDefault();setDragging(false);handleFile(e.dataTransfer.files[0])}}
            onClick={()=>fileRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all duration-200 ${dragging?"border-blue-500 bg-blue-500/10":"border-gray-700 hover:border-gray-600 hover:bg-gray-800/40"}`}
          >
            <input ref={fileRef} type="file" className="hidden" accept=".csv,.xlsx,.xls,.db,.sqlite,.sqlite3" onChange={e=>handleFile(e.target.files[0])}/>
            {busy ? (
              <div className="flex flex-col items-center gap-3">
                <RefreshCw size={28} className="text-blue-400 animate-spin"/>
                <p className="text-sm text-gray-400">Processing...</p>
              </div>
            ) : (
              <>
                <Upload size={28} className="text-gray-600 mx-auto mb-3"/>
                <p className="text-sm font-semibold text-gray-300 mb-1">Drop file here or click to browse</p>
                <p className="text-xs text-gray-600">CSV · XLSX · SQLite · DB — max 200 MB</p>
              </>
            )}
          </div>
        )}

        {/* Remote tab */}
        {tab==="remote" && (
          <div className="space-y-3">
            <input type="text" value={remoteURL} onChange={e=>setRemoteURL(e.target.value)}
              placeholder="postgresql://user:pass@host:5432/mydb"
              className="w-full bg-gray-800 border border-gray-700 focus:border-blue-500 rounded-xl px-4 py-3 text-sm text-gray-200 placeholder-gray-600 outline-none transition-colors font-mono"/>
            <p className="text-xs text-gray-600 px-1">Supports PostgreSQL · MySQL · MongoDB</p>
            <button onClick={handleRemote} disabled={busy||!remoteURL.trim()}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl text-sm transition-colors flex items-center justify-center gap-2">
              {busy ? <><RefreshCw size={15} className="animate-spin"/>Connecting...</> : <><Link size={15}/>Connect Database</>}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};

// ── Schema Panel ──────────────────────────────────────────────────
const SchemaPanel = ({ open, setOpen }) => {
  const { schema } = useApp();
  if (!schema) return null;
  return (
    <div className="px-3 pb-2">
      <button onClick={()=>setOpen(!open)}
        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs text-gray-500 hover:text-gray-300 hover:bg-gray-800 transition-all">
        <Database size={13}/>
        <span className="flex-1 text-left truncate">Schema</span>
        <ChevronRight size={12} className={`transition-transform ${open?"rotate-90":""}`}/>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{height:0,opacity:0}} animate={{height:"auto",opacity:1}} exit={{height:0,opacity:0}} className="overflow-hidden">
            <div className="pl-3 pr-1 pt-1 pb-2 max-h-64 overflow-y-auto">
              {schema.tables?.map(tbl=>(
                <div key={tbl.name} className="mb-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-semibold text-gray-300 truncate">{tbl.name}</span>
                    <span className="text-[9px] text-gray-600 ml-1 flex-shrink-0">{tbl.row_count?.toLocaleString()} rows</span>
                  </div>
                  {tbl.columns?.map(col=>(
                    <div key={col.name} className="flex items-center justify-between py-0.5 pl-2">
                      <span className="text-[10px] text-gray-400 truncate">{col.name}</span>
                      <span className="text-[9px] text-gray-600 font-mono ml-1 flex-shrink-0">{col.type}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ── PDF Export ────────────────────────────────────────────────────
const exportToPDF = async (messages, sessionId) => {
  const pdf = new jsPDF({ orientation:"p", unit:"mm", format:"a4" });
  let y = 20;
  pdf.setFontSize(18); pdf.setTextColor(13,148,136);
  pdf.text("V2V — Session Report", 105, y, { align:"center" }); y+=6;
  pdf.setFontSize(9);  pdf.setTextColor(100,116,139);
  pdf.text(`Session: ${sessionId}   Generated: ${new Date().toLocaleString()}`, 105, y, { align:"center" }); y+=12;

  for (const msg of messages.filter(m=>m.role==="assistant"&&m.chart_type)) {
    if (y>240) { pdf.addPage(); y=20; }
    pdf.setFontSize(10); pdf.setTextColor(30,30,30);
    const qt = pdf.splitTextToSize(`Q: ${msg.query||msg.text}`, 182);
    pdf.text(qt, 14, y); y+=qt.length*5+2;
    pdf.setFontSize(8); pdf.setTextColor(100,116,139);
    pdf.text(`Chart: ${msg.chart_type}  |  Tool: ${msg.tool}`, 14, y); y+=7;
    const el = document.getElementById(`chart-${msg.id}`);
    if (el) {
      try {
        const canvas = await html2canvas(el, { backgroundColor:"#111827", scale:1.5 });
        const img    = canvas.toDataURL("image/png");
        const w=182, h=Math.min((canvas.height/canvas.width)*w, 80);
        if (y+h>270) { pdf.addPage(); y=20; }
        pdf.addImage(img,"PNG",14,y,w,h); y+=h+4;
      } catch(_){}
    }
    if (msg.insight) {
      pdf.setFontSize(9); pdf.setTextColor(59,130,246);
      const il = pdf.splitTextToSize(`Insight: ${msg.insight}`, 182);
      pdf.text(il,14,y); y+=il.length*5+8;
    }
  }
  pdf.save(`v2v-report-${sessionId?.slice(0,8)}.pdf`);
};
// ── Sessions Panel ───────────────────────────────────────────────
const SessionsPanel = ({ onClose }) => {
  const { allSessions, sessionId, switchSession, deleteSessionById, showToast, getMessageCount, getLastUserQuery } = useApp();
  const navigate = useNavigate();
  const [previews, setPreviews] = useState({});

  // Load message count + last query for every session in IndexedDB
  useEffect(() => {
    if (!allSessions.length) return;
    allSessions.forEach(async (sess) => {
      const [count, lastQuery] = await Promise.all([
        getMessageCount(sess.session_id),
        getLastUserQuery(sess.session_id),
      ]);
      setPreviews(prev => ({ ...prev, [sess.session_id]: { count, lastQuery } }));
    });
  }, [allSessions, getMessageCount, getLastUserQuery]);

  const handleSwitch = async (sess) => {
    await switchSession(sess);
    onClose();
    navigate("/chat");
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    await deleteSessionById(id);
    showToast("Session removed", "info");
  };

  if (allSessions.length === 0) return (
    <div className="px-4 py-8 flex flex-col items-center gap-2 text-center">
      <Clock size={22} className="text-gray-700"/>
      <p className="text-xs text-gray-600">No past sessions yet.</p>
      <p className="text-[10px] text-gray-700">Upload a file to create a session.</p>
    </div>
  );

  return (
    <div className="px-2 py-1 space-y-0.5">
      {allSessions.map(sess => {
        const preview  = previews[sess.session_id];
        const isActive = sess.session_id === sessionId;
        const queries  = preview?.count ? Math.floor(preview.count / 2) : 0;
        return (
          <button key={sess.session_id} onClick={() => handleSwitch(sess)}
            className={`w-full text-left px-3 py-2.5 rounded-xl transition-all group ${
              isActive
                ? "bg-blue-600/20 border border-blue-500/30"
                : "hover:bg-gray-800/80 border border-transparent"
            }`}>
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0 flex-1">
                {/* Filename */}
                <p className={`text-[11px] font-semibold truncate leading-tight ${
                  isActive ? "text-blue-300" : "text-gray-200"
                }`}>
                  {sess.filename || sess.session_id.slice(0, 14) + "…"}
                </p>
                {/* Last query preview */}
                {preview?.lastQuery && (
                  <p className="text-[10px] text-gray-500 truncate mt-0.5 leading-tight italic">
                    "{preview.lastQuery}"
                  </p>
                )}
                {/* Date + query count + active badge */}
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className="text-[9px] text-gray-600">
                    {new Date(sess.created_at).toLocaleDateString("en-IN", {
                      day: "2-digit", month: "short", year: "2-digit",
                    })}
                  </span>
                  {queries > 0 && (
                    <span className="text-[9px] bg-gray-800 text-gray-500 px-1.5 py-0.5 rounded-full">
                      {queries} {queries === 1 ? "query" : "queries"}
                    </span>
                  )}
                  {isActive && (
                    <span className="text-[9px] text-green-400">● active</span>
                  )}
                </div>
              </div>
              {/* Delete */}
              <button
                onClick={(e) => handleDelete(e, sess.session_id)}
                className="opacity-0 group-hover:opacity-100 p-1 text-gray-600 hover:text-red-400 transition-all flex-shrink-0 mt-0.5">
                <Trash2 size={11}/>
              </button>
            </div>
          </button>
        );
      })}
    </div>
  );
};
// ── Main ChatPage ─────────────────────────────────────────────────
export default function ChatPage() {
  const {
    sessionId, filename, messages,
    loading, setLoading,
    showToast, addMessage, clearSession, deactivateSession,
    appendToSession,
    allSessions,
  } = useApp();

  const [input,       setInput]       = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [schemaOpen,  setSchemaOpen]  = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 768);
  const [sidebarView,  setSidebarView]  = useState("chat");
  const [addingFile, setAddingFile]   = useState(false);
  const bottomRef   = useRef(null);
  const recRef      = useRef(null);
  const addFileRef  = useRef(null);
  const navigate    = useNavigate();

  // Auto-close sidebar on resize to mobile
  useEffect(() => {
    const onResize = () => { if (window.innerWidth < 768) setSidebarOpen(false); };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages, loading]);

  // ── Add file to current session ───────────────────────────────
  const handleAddFile = useCallback(async (file) => {
    if (!file || !sessionId) return;
    const ext = "." + file.name.split(".").pop().toLowerCase();
    if (![".csv",".xlsx",".xls",".db",".sqlite",".sqlite3"].includes(ext)) {
      showToast("Unsupported format. Use CSV, XLSX or SQLite.", "error");
      return;
    }
    if (file.size > 200 * 1024 * 1024) {
      showToast("File too large. Max 200 MB.", "error");
      return;
    }
    try {
      setAddingFile(true);
      const res = await uploadFile(file, sessionId);
      await appendToSession({ ...res, filename: file.name });
      showToast(`"${file.name}" added to session!`, "success");
    } catch (e) {
      showToast(friendlyError(e, "addFile"), "error");
    } finally {
      setAddingFile(false);
      if (addFileRef.current) addFileRef.current.value = "";
    }
  }, [sessionId, showToast, appendToSession]);

  // ── Send query ────────────────────────────────────────────────
  const handleSend = useCallback(async (text) => {
    const query = (text||input).trim();
    if (!query||!sessionId||loading) return;
    setInput("");
    const userMsg = { id:Date.now(), role:"user", text:query, timestamp:new Date().toISOString() };
    await addMessage(userMsg);
    setLoading(true);
    try {
      const res = await sendQuery(sessionId, query);
      console.log("[V2V] API response:", JSON.stringify(res, null, 2));
      await addMessage({
        id: Date.now()+1, role:"assistant", query,
        text: res.insight||"",
        chart_type: res.chart_type, tool: res.tool,
        columns: res.columns, data: res.data,
        sql: res.sql||res.code, insight: res.insight,
        historical: res.historical, predicted: res.predicted,
        model_used: res.model_used,
        chart_url: res.chart_url || null,
        timestamp: new Date().toISOString(),
      });
    } catch(e) {
      const friendly = friendlyError(e, "query");
      if (e.status === 404) {
        showToast("Session expired. Please re-upload your file.", "error");
        await clearSession();
      } else {
        await addMessage({
          id: Date.now()+1, role: "assistant", text: "",
          error: friendly,
          _retryQuery: query,   // stash original query for Retry button
          timestamp: new Date().toISOString(),
        });
      }
    } finally { setLoading(false); }
  }, [input, sessionId, loading, addMessage, setLoading, showToast, clearSession]);

  // ── Retry listener — MessageBubble fires a custom event ──────
  useEffect(() => {
    const onRetry = (e) => handleSend(e.detail);
    window.addEventListener("v2v:retry", onRetry);
    return () => window.removeEventListener("v2v:retry", onRetry);
  }, [handleSend]);

  // ── Voice ─────────────────────────────────────────────────────
  const toggleMic = () => {
    if (isRecording) { recRef.current?.stop(); setIsRecording(false); return; }
    const SR = window.SpeechRecognition||window.webkitSpeechRecognition;
    if (!SR) { showToast("Voice not supported in this browser","error"); return; }
    const rec = new SR();
    rec.lang="en-IN"; rec.continuous=false; rec.interimResults=false;
    rec.onresult = e => { setInput(e.results[0][0].transcript); setIsRecording(false); };
    rec.onerror  = () => setIsRecording(false);
    rec.onend    = () => setIsRecording(false);
    rec.start(); recRef.current=rec; setIsRecording(true);
  };

  // Backend auto-decides visualization vs prediction based on query
  const PROMPTS = [
    "Total sales by country",
    "Monthly revenue trend",
    "Top 10 customers",
    "Forecast sales next 3 months",
    "Sales by product line",
  ];

  const hasSession = !!sessionId;

  return (
    <div className="flex h-screen bg-gray-900 text-white overflow-hidden" style={{fontFamily:"'DM Sans',sans-serif"}}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=DM+Sans:wght@400;500;600&display=swap');`}</style>

      {/* Mobile sidebar overlay backdrop */}
      {sidebarOpen && (
        <div className="md:hidden fixed inset-0 bg-black/50 z-30" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.aside initial={{width:0,opacity:0}} animate={{width:220,opacity:1}} exit={{width:0,opacity:0}} transition={{duration:0.25}}
            className="bg-gray-950 border-r border-gray-800 flex flex-col h-full flex-shrink-0 overflow-hidden fixed md:relative z-40 md:z-auto">

            {/* Logo */}
            <div className="flex items-center gap-2 px-4 py-4 border-b border-gray-800">
              <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center"><BarChart2 size={15} className="text-white"/></div>
              <span className="font-bold text-white text-base" style={{fontFamily:"'Sora',sans-serif"}}>V2V</span>
            </div>

            {/* File badge */}
            {hasSession && filename && (
              <div className="px-4 py-3 border-b border-gray-800">
                <p className="text-[10px] text-gray-600 uppercase tracking-widest mb-1">Active file</p>
                <p className="text-xs text-gray-300 font-medium truncate">{filename}</p>
                <span className="text-[9px] bg-green-500/20 text-green-400 px-2 py-0.5 rounded-full mt-1 inline-block">● Connected</span>
              </div>
            )}

            {/* Actions */}
            <div className="px-3 pt-3 space-y-1.5">
              <button onClick={()=>{ deactivateSession(); setSidebarView("chat"); }} className="w-full flex items-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold px-3 py-2.5 rounded-xl transition-colors">
                <Plus size={14}/> New Session
              </button>
            </div>

            {/* Nav */}
            <nav className="px-3 pt-4 flex flex-col gap-0.5">
              {[
                { icon:<MessageSquare size={14}/>, label:"Chat",     view:"chat"     },
                { icon:<Clock size={14}/>,         label:"Sessions", view:"sessions" },
              ].map(item => (
                <button key={item.label} onClick={() => setSidebarView(item.view)}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-all ${
                    sidebarView === item.view
                      ? "bg-blue-600/20 text-blue-300 border border-blue-500/20"
                      : "text-gray-400 hover:text-gray-200 hover:bg-gray-800 border border-transparent"
                  }`}>
                  {item.icon}
                  {item.label}
                  {item.view === "sessions" && allSessions.length > 0 && (
                    <span className="ml-auto text-[9px] bg-gray-700 text-gray-400 px-1.5 py-0.5 rounded-full">
                      {allSessions.length}
                    </span>
                  )}
                </button>
              ))}
            </nav>

            {/* Content: Sessions list or Schema */}
            <div className="flex-1 overflow-y-auto pt-2">
              {sidebarView === "sessions" ? (
                <>
                  <p className="text-[10px] text-gray-600 uppercase tracking-widest px-4 pt-1 pb-2">Past Sessions</p>
                  <SessionsPanel onClose={() => setSidebarView("chat")}/>
                </>
              ) : (
                hasSession && <SchemaPanel open={schemaOpen} setOpen={setSchemaOpen}/>
              )}
            </div>

            {/* Bottom */}
            <div className="px-3 py-3 border-t border-gray-800 flex items-center justify-between">
              <button onClick={()=>navigate("/")} className="text-gray-600 hover:text-gray-400 transition-colors"><Home size={15}/></button>
              <button className="text-gray-600 hover:text-gray-400 transition-colors"><Settings size={15}/></button>
              <button className="text-gray-600 hover:text-gray-400 transition-colors"><HelpCircle size={15}/></button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden">

        {/* Top bar */}
        <header className="flex items-center justify-between px-3 sm:px-5 py-3 border-b border-gray-800 bg-gray-900/80 backdrop-blur-sm flex-shrink-0">
          <div className="flex items-center gap-2 sm:gap-3">
            <button onClick={()=>setSidebarOpen(!sidebarOpen)} className="text-gray-600 hover:text-gray-300 transition-colors">
              <ChevronRight size={18} className={`transition-transform ${sidebarOpen?"rotate-180":""}`}/>
            </button>
            {hasSession && <><span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block"/><span className="text-xs text-gray-400 font-medium hidden sm:inline">Session active</span></>}
          </div>
          {hasSession && (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button onClick={()=>exportToPDF(messages,sessionId)}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 border border-gray-700 hover:border-gray-600 px-2 sm:px-3 py-1.5 rounded-lg transition-all">
                <Download size={12}/><span className="hidden sm:inline">Export PDF</span>
              </button>
              <button onClick={()=>clearSession()}
                className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-red-400 border border-gray-700 hover:border-red-500/30 px-2 sm:px-3 py-1.5 rounded-lg transition-all">
                <Trash2 size={12}/><span className="hidden sm:inline">Clear</span>
              </button>
            </div>
          )}
        </header>

        {/* Upload view OR Chat view */}
        {!hasSession ? <UploadPanel/> : (
          <>
            <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6">
              {messages.length===0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-4">
                  <motion.div initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} transition={{duration:0.5}}>
                    <div className="w-12 h-12 rounded-2xl bg-blue-600/20 border border-blue-500/20 flex items-center justify-center mb-4 mx-auto">
                      <BarChart2 size={22} className="text-blue-400"/>
                    </div>
                    <h2 className="text-lg sm:text-xl font-bold text-white mb-2" style={{fontFamily:"'Sora',sans-serif"}}>What do you want to analyze today?</h2>
                    <p className="text-gray-500 text-xs sm:text-sm max-w-sm mx-auto">Ask a question in any language, or try a quick prompt below.</p>
                  </motion.div>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto">
                  <AnimatePresence>
                    {messages.map(msg => <MessageBubble key={msg.id} msg={msg}/>)}
                  </AnimatePresence>
                  {loading && (
                    <motion.div initial={{opacity:0,x:-12}} animate={{opacity:1,x:0}} className="flex gap-2.5 mb-4">
                      <div className="w-7 h-7 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
                        <BarChart2 size={13} className="text-blue-400"/>
                      </div>
                      <div className="bg-gray-800/60 border border-gray-700 rounded-2xl px-4 py-3 flex items-center gap-2.5">
                        {[0,1,2].map(i=>(
                          <motion.div key={i} className="w-1.5 h-1.5 rounded-full bg-blue-400"
                            animate={{scale:[1,1.4,1],opacity:[0.5,1,0.5]}} transition={{duration:0.8,repeat:Infinity,delay:i*0.2}}/>
                        ))}
                        <span className="text-xs text-gray-500">Analyzing your data...</span>
                      </div>
                    </motion.div>
                  )}
                  <div ref={bottomRef}/>
                </div>
              )}
            </div>

            {/* Input */}
            <div className="px-3 sm:px-6 pb-4 sm:pb-6 flex-shrink-0">
              <div className="max-w-3xl mx-auto">
                <div className="flex gap-2 mb-3 overflow-x-auto pb-1 scrollbar-hide">
                  {PROMPTS.map(pr=>(
                    <button key={pr} onClick={()=>handleSend(pr)}
                      className="text-xs text-gray-400 border border-gray-700 hover:border-gray-500 hover:text-gray-200 px-3 py-1.5 rounded-full transition-all whitespace-nowrap flex-shrink-0">{pr}</button>
                  ))}
                </div>
                <div className={`bg-gray-800/80 border rounded-2xl overflow-hidden transition-all duration-300 ${isRecording?"border-blue-500/60 shadow-lg shadow-blue-500/10":"border-gray-700 focus-within:border-gray-600"}`}>
                  <div className="flex items-center px-4 pt-3 pb-1 gap-3">
                    {isRecording ? <Waveform/> : (
                      <textarea rows={1} value={input} onChange={e=>setInput(e.target.value)}
                        onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();handleSend();}}}
                        placeholder="Ask anything about your data — visualization or forecast..."
                        className="flex-1 bg-transparent text-sm text-gray-200 placeholder-gray-600 resize-none outline-none leading-relaxed"
                        style={{minHeight:"28px",maxHeight:"120px"}}/>
                    )}
                  </div>
                  {/* Hidden file input for adding file to session */}
                  <input ref={addFileRef} type="file" className="hidden"
                    accept=".csv,.xlsx,.xls,.db,.sqlite,.sqlite3"
                    onChange={e => { handleAddFile(e.target.files[0]); }}/>
                  <div className="flex items-center justify-between px-4 pb-3 pt-1">
                    <div className="flex items-center gap-2">
                      {/* {["Tools","Agent"].map(l=>(
                        <button key={l} className="flex items-center gap-1 text-[11px] text-gray-500 hover:text-gray-300 border border-gray-700 hover:border-gray-600 px-2.5 py-1 rounded-lg transition-all">
                          {l}<ChevronDown size={11}/>
                        </button>
                      ))} */}
                      <button onClick={() => addFileRef.current?.click()} disabled={addingFile}
                        title="Add another file to this session"
                        className="flex items-center gap-1 text-[11px] text-gray-500 hover:text-gray-300 border border-gray-700 hover:border-gray-600 px-2.5 py-1 rounded-lg transition-all disabled:opacity-50">
                        {addingFile ? <RefreshCw size={11} className="animate-spin"/> : <FilePlus size={11}/>}
                        Add File
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <motion.button onClick={toggleMic} whileTap={{scale:0.9}}
                        className={`p-2 rounded-xl transition-all ${isRecording?"bg-blue-600 text-white shadow-lg shadow-blue-500/30":"text-gray-500 hover:text-gray-300 hover:bg-gray-700"}`}>
                        {isRecording?<MicOff size={15}/>:<Mic size={15}/>}
                      </motion.button>
                      <motion.button onClick={()=>handleSend()} whileTap={{scale:0.9}} disabled={!input.trim()||loading}
                        className={`p-2 rounded-xl transition-all ${input.trim()&&!loading?"bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20":"bg-gray-700 text-gray-600 cursor-not-allowed"}`}>
                        <Send size={15}/>
                      </motion.button>
                    </div>
                  </div>
                </div>
                <p className="text-center text-[10px] text-gray-700 mt-2">V2V can make mistakes. Always verify important insights.</p>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}