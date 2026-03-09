import { useEffect, useRef, useState } from "react";
import { motion, useInView, useScroll, useTransform, AnimatePresence } from "framer-motion";
import { ArrowRight, Mic, BarChart2, TrendingUp, Table, FileSpreadsheet, Database, ChevronDown, Menu, X, Upload, MessageSquare, Zap, Shield, Globe, Download } from "lucide-react";
import { Bar, Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, Filler);

// ── Dummy chart data ──────────────────────────────────────────────
const barData = {
  labels: ["USA", "France", "Australia", "UK", "Spain", "Germany"],
  datasets: [{
    label: "Total Sales",
    data: [3627, 1110, 630, 478, 342, 290],
    backgroundColor: ["#3b82f6","#6366f1","#8b5cf6","#06b6d4","#10b981","#f59e0b"],
    borderRadius: 6,
  }],
};

const lineData = {
  labels: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],
  datasets: [{
    label: "Revenue",
    data: [42,55,48,70,65,80,74,90,85,95,88,110],
    borderColor: "#3b82f6",
    backgroundColor: "rgba(59,130,246,0.1)",
    tension: 0.4,
    fill: true,
    pointBackgroundColor: "#3b82f6",
    pointRadius: 4,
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
    },
    {
      label: "Forecast",
      data: [null,null,null,null,null,null,null,null,null,null,null,110,120,132,145],
      borderColor: "#f97316",
      borderDash: [6,3],
      tension: 0.4,
      pointRadius: 3,
    },
  ],
};

const chartOpts = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false }, tooltip: { enabled: true } },
  scales: {
    x: { grid: { display: false }, ticks: { font: { size: 10 }, color: "#94a3b8" } },
    y: { grid: { color: "#f1f5f9" }, ticks: { font: { size: 10 }, color: "#94a3b8" } },
  },
};

// ── Reusable fade-in wrapper ──────────────────────────────────────
const FadeIn = ({ children, delay = 0, y = 24, className = "" }) => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

// ── Navbar ────────────────────────────────────────────────────────
const Navbar = () => {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handler);
    return () => window.removeEventListener("scroll", handler);
  }, []);

  const navLinks = ["Product","Use Cases","Features","Pricing"];

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? "bg-white/50 backdrop-blur-md shadow-md" : "bg-white"}`}>
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
            <BarChart2 size={25} className="text-white" />
          </div>
          <span className="text-xl font-bold text-blue-600" style={{ fontFamily: "'Sora', sans-serif" }}>V2V</span>
        </div>

        {/* Desktop nav */}
        {/* <nav className="hidden md:flex items-center gap-8">
          {navLinks.map(l => (
            <a key={l} href="#" className="text-sm text-gray-600 hover:text-gray-900 font-medium flex items-center gap-1 transition-colors">
              {l} {l !== "Pricing" && <ChevronDown size={14} />}
            </a>
          ))}
        </nav> */}

        {/* CTA */}
        <div className="hidden md:flex items-center gap-3">
          <a href="#" className="text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors">Log In</a>
          <a href="#" className="text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors">
            Sign Up
          </a>
        </div>

        {/* Mobile hamburger */}
        <button className="md:hidden text-gray-700" onClick={() => setOpen(!open)}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white border-t border-gray-100 px-6 pb-4"
          >
            {navLinks.map(l => (
              <a key={l} href="#" className="block py-3 text-sm font-medium text-gray-700 border-b border-gray-50">{l}</a>
            ))}
            <div className="flex gap-3 pt-4">
              <a href="#" className="flex-1 text-center py-2 text-sm font-medium border border-gray-300 rounded-lg text-gray-700">Log In</a>
              <a href="#" className="flex-1 text-center py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg">Sign Up</a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

// ── Hero ──────────────────────────────────────────────────────────
const Hero = () => {
  const { scrollY } = useScroll();
  const mockY = useTransform(scrollY, [0, 400], [0, 60]);

  return (
    <section className="pt-24 sm:pt-28 pb-0 bg-white text-center overflow-hidden">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 bg-blue-50 border border-blue-100 rounded-full px-4 py-1.5 mb-8"
        >
          <span className="bg-blue-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">New</span>
          <span className="text-sm text-gray-700 font-medium">V2V Prediction Module</span>
          <ArrowRight size={14} className="text-gray-500" />
        </motion.div>

        {/* Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="text-3xl sm:text-5xl md:text-6xl font-extrabold text-gray-900 leading-tight tracking-tight mb-6"
          style={{ fontFamily: "'Sora', sans-serif" }}
        >
          The AI Data Analyst<br />
          <span className="text-blue-600">for Everyone</span>
        </motion.h1>

        {/* Subtext */}
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-base sm:text-lg text-gray-500 max-w-2xl mx-auto mb-8 sm:mb-10 leading-relaxed px-2"
        >
          Upload your data, speak or type your question in any language, and get
          instant charts, insights and predictions. No SQL. No coding.
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex flex-col sm:flex-row gap-3 justify-center mb-16"
        >
          <a href="/chat" className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-7 py-3.5 rounded-xl transition-all shadow-lg shadow-blue-200 hover:shadow-blue-300">
            Try V2V free <ArrowRight size={16}/>
          </a>
        </motion.div>
      </div>

      {/* App mockup */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
        style={{ y: mockY }}
        className="max-w-5xl mx-auto px-3 sm:px-6"
      >
        <div className="rounded-xl sm:rounded-2xl overflow-hidden shadow-2xl border border-gray-200 bg-gradient-to-br from-teal-100 via-blue-50 to-indigo-100 p-2 sm:p-3">
          <div className="bg-white rounded-xl overflow-hidden shadow-inner">
            {/* Mock window bar */}
            <div className="flex items-center gap-2 px-4 py-3 bg-gray-50 border-b border-gray-100">
              <div className="w-3 h-3 rounded-full bg-red-400" />
              <div className="w-3 h-3 rounded-full bg-yellow-400" />
              <div className="w-3 h-3 rounded-full bg-green-400" />
              <div className="ml-4 flex-1 bg-gray-200 rounded-full h-5 max-w-xs" />
              <div className="flex items-center gap-1.5 text-xs text-green-600 font-medium">
                <span className="w-2 h-2 rounded-full bg-green-500 inline-block" /> Connected
              </div>
            </div>
            {/* Mock body */}
            <div className="flex h-56 sm:h-80">
              {/* Sidebar */}
              <div className="w-48 border-r border-gray-100 p-4 hidden md:block">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Workspace</p>
                {["New Chat", "Sales Analysis", "Forecasting", "Data Sources"].map((item, i) => (
                  <div key={i} className={`flex items-center gap-2 px-2 py-2 rounded-lg mb-1 text-sm ${i === 1 ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-600 hover:bg-gray-50"}`}>
                    <MessageSquare size={13} />
                    {item}
                  </div>
                ))}
              </div>
              {/* Chat area */}
              <div className="flex-1 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex gap-3 mb-4">
                    <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-blue-600">U</span>
                    </div>
                    <div className="bg-gray-100 rounded-2xl rounded-tl-none px-4 py-2.5 text-sm text-gray-700 max-w-xs">
                      Show me total sales by country for 2024
                    </div>
                  </div>
                  <div className="ml-10">
                    <p className="text-xs font-semibold text-gray-500 mb-2">Sales by Country — 2024</p>
                    <div className="h-36 w-full">
                      <Bar data={barData} options={chartOpts} />
                    </div>
                  </div>
                </div>
                {/* Input */}
                <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 mt-4">
                  <Mic size={15} className="text-blue-500" />
                  <span className="text-sm text-gray-400 flex-1">Ask anything about your data...</span>
                  <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center">
                    <ArrowRight size={13} className="text-white" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
};

// ── How It Works ──────────────────────────────────────────────────
const HowItWorks = () => {
  const steps = [
    {
      num: "1",
      title: "Connect all your data sources",
      desc: "Upload CSV, Excel, SQLite or connect databases like PostgreSQL, MySQL and more.",
      icon: <Upload size={28} className="text-blue-600" />,
      visual: (
        <div className="h-44 flex items-center justify-center gap-3 flex-wrap p-4">
          {[
            { label: "XLSX", color: "bg-green-100 text-green-700", icon: <FileSpreadsheet size={18} /> },
            { label: "CSV", color: "bg-blue-100 text-blue-700", icon: <Table size={18} /> },
            { label: "SQLite", color: "bg-orange-100 text-orange-700", icon: <Database size={18} /> },
          ].map((f, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 + 0.2 }}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl ${f.color} text-sm font-semibold shadow-sm`}
            >
              {f.icon} {f.label}
            </motion.div>
          ))}
        </div>
      ),
    },
    {
      num: "2",
      title: "Ask for analysis",
      desc: "Speak or type your question in any language. Our multilingual AI understands you.",
      icon: <Mic size={28} className="text-blue-600" />,
      visual: (
        <div className="h-44 flex flex-col items-center justify-center gap-3 p-4">
          <div className="bg-white border border-gray-200 rounded-2xl px-5 py-3 shadow-md text-sm text-gray-700 max-w-xs text-center">
            Predict customer churn from purchase history
          </div>
          <div className="flex gap-1 items-end h-8">
            {[4,7,5,9,6,8,5,7,4,6,8,5,7].map((h, i) => (
              <motion.div
                key={i}
                className="w-1.5 bg-blue-400 rounded-full"
                animate={{ height: [h * 3, h * 5, h * 3] }}
                transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.08 }}
              />
            ))}
          </div>
          <p className="text-xs text-gray-400">Voice recognized • Multilingual</p>
        </div>
      ),
    },
    {
      num: "3",
      title: "Get results, instantly",
      desc: "Choose from charts, tables, KPI cards or full forecast reports tailored to your data.",
      icon: <Zap size={28} className="text-blue-600" />,
      visual: (
        <div className="h-44 p-3">
          <Line data={lineData} options={{ ...chartOpts, plugins: { legend: { display: false } } }} />
        </div>
      ),
    },
  ];

  return (
    <section className="py-16 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <FadeIn className="text-center mb-10 sm:mb-16">
          <h2 className="text-2xl sm:text-4xl font-extrabold text-gray-900 mb-4" style={{ fontFamily: "'Sora', sans-serif" }}>
            Add data, ask questions
          </h2>
          <p className="text-sm sm:text-lg text-gray-500">Ask for what you want and V2V analyzes the data for you</p>
        </FadeIn>

        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
          {steps.map((s, i) => (
            <FadeIn key={i} delay={i * 0.12}>
              <div className="bg-gray-50 border border-gray-100 rounded-2xl overflow-hidden hover:shadow-lg transition-shadow duration-300">
                <div className="relative">
                  <span className="absolute top-3 left-3 w-7 h-7 rounded-lg bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center z-10">
                    {s.num}
                  </span>
                  {s.visual}
                </div>
                <div className="p-5 pt-3">
                  <h3 className="font-bold text-gray-900 text-base mb-1">{s.title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{s.desc}</p>
                </div>
              </div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  );
};

// ── Use Cases ─────────────────────────────────────────────────────
const UseCases = () => {
  const cases = [
    {
      role: "Finance Analyst",
      desc: "Balance sheet creation and revenue trend analysis",
      color: "from-blue-50 to-indigo-50",
      chart: <Bar data={{
        labels: ["Q1","Q2","Q3","Q4"],
        datasets: [
          { label: "Revenue", data: [120,145,132,160], backgroundColor: "#3b82f6", borderRadius: 4 },
          { label: "Expenses", data: [90,100,95,115], backgroundColor: "#e0e7ff", borderRadius: 4 },
        ],
      }} options={{ ...chartOpts, plugins: { legend: { display: false } } }} />,
    },
    {
      role: "Marketing",
      desc: "Acquisition channel efficiency and campaign performance",
      color: "from-purple-50 to-pink-50",
      chart: <Line data={{
        labels: ["Jan","Feb","Mar","Apr","May","Jun"],
        datasets: [
          { label: "Clicks", data: [400,550,480,700,650,800], borderColor: "#8b5cf6", tension: 0.4, fill: false, pointRadius: 3 },
          { label: "Conversions", data: [40,60,52,80,70,95], borderColor: "#ec4899", tension: 0.4, fill: false, pointRadius: 3 },
        ],
      }} options={{ ...chartOpts, plugins: { legend: { display: false } } }} />,
    },
    {
      role: "Operations",
      desc: "Forecasting and inventory optimization",
      color: "from-teal-50 to-cyan-50",
      chart: <Line data={forecastData} options={{ ...chartOpts, plugins: { legend: { display: false } } }} />,
    },
    {
      role: "Business Owners",
      desc: "Cash flow forecasting and budgeting",
      color: "from-orange-50 to-amber-50",
      chart: <Bar data={{
        labels: ["Jan","Feb","Mar","Apr","May","Jun"],
        datasets: [{ label: "Cash Flow", data: [30,-10,50,40,60,80], backgroundColor: (ctx) => ctx.raw < 0 ? "#fca5a5" : "#34d399", borderRadius: 4 }],
      }} options={{ ...chartOpts, plugins: { legend: { display: false } } }} />,
    },
    {
      role: "Data Science",
      desc: "Data cleaning, preparation and EDA",
      color: "from-green-50 to-emerald-50",
      chart: (
        <div className="h-full flex items-center justify-center">
          <div className="w-full overflow-hidden rounded-lg border border-gray-200">
            <table className="w-full text-xs">
              <thead className="bg-gray-100">
                <tr>{["ID","Product","Qty","Sales"].map(h => <th key={h} className="px-2 py-1.5 text-left font-semibold text-gray-600">{h}</th>)}</tr>
              </thead>
              <tbody>
                {[["001","Standard","12","$5,308"],["002","Plus","5","$6,397"],["003","Enterprise","3","$4,524"]].map((r,i) => (
                  <tr key={i} className="border-t border-gray-100">
                    {r.map((c,j) => <td key={j} className="px-2 py-1.5 text-gray-700">{c}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ),
    },
    {
      role: "Production Managers",
      desc: "Defect tracking, yield analysis and shift reporting",
      color: "from-red-50 to-rose-50",
      chart: <Bar data={{
        labels: ["Shift A","Shift B","Shift C","Shift D"],
        datasets: [
          { label: "Output", data: [980,1120,870,1050], backgroundColor: "#10b981", borderRadius: 4 },
          { label: "Defects", data: [12,8,22,14], backgroundColor: "#f87171", borderRadius: 4 },
        ],
      }} options={{ ...chartOpts, plugins: { legend: { display: false } } }} />,
    },
  ];

  return (
    <section className="py-16 sm:py-24 bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <FadeIn className="text-center mb-10 sm:mb-16">
          <h2 className="text-2xl sm:text-4xl font-extrabold text-gray-900 mb-4" style={{ fontFamily: "'Sora', sans-serif" }}>
            A V2V for every job
          </h2>
          <p className="text-sm sm:text-lg text-gray-500">Trusted by analysts, managers, and business owners alike</p>
        </FadeIn>

        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5">
          {cases.map((c, i) => (
            <FadeIn key={i} delay={i * 0.08}>
              <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group">
                <div className={`h-48 bg-gradient-to-br ${c.color} p-4`}>
                  {c.chart}
                </div>
                <div className="p-5">
                  <h3 className="font-bold text-gray-900 text-base mb-1">{c.role}</h3>
                  <p className="text-sm text-gray-500 mb-3">{c.desc}</p>
                </div>
              </div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  );
};

// ── Features ──────────────────────────────────────────────────────
const Features = () => {
  const feats = [
    {
      icon: <Mic size={24} className="text-blue-600" />,
      title: "Multilingual Voice Input",
      desc: "Speak in any language — powered by Sarvam API speech-to-text",
      gradient: "from-blue-500/10 to-blue-600/5",
      border: "hover:border-blue-300",
      iconBg: "bg-blue-100",
      tag: "Voice",
    },
    {
      icon: <TrendingUp size={24} className="text-violet-600" />,
      title: "ML Predictions",
      desc: "Toggle Prediction Mode and forecast future trends with Prophet & Random Forest",
      gradient: "from-violet-500/10 to-violet-600/5",
      border: "hover:border-violet-300",
      iconBg: "bg-violet-100",
      tag: "AI",
    },
    {
      icon: <Globe size={24} className="text-teal-600" />,
      title: "Any Data Format",
      desc: "Upload CSV, Excel, SQLite files or connect directly to your database",
      gradient: "from-teal-500/10 to-teal-600/5",
      border: "hover:border-teal-300",
      iconBg: "bg-teal-100",
      tag: "Upload",
    },
    {
      icon: <Shield size={24} className="text-green-600" />,
      title: "Offline Mode",
      desc: "Run entirely on your machine for maximum data privacy and security",
      gradient: "from-green-500/10 to-green-600/5",
      border: "hover:border-green-300",
      iconBg: "bg-green-100",
      tag: "Privacy",
    },
    {
      icon: <Download size={24} className="text-orange-600" />,
      title: "Export Reports",
      desc: "Download your analysis as CSV, JSON or a full PDF report instantly",
      gradient: "from-orange-500/10 to-orange-600/5",
      border: "hover:border-orange-300",
      iconBg: "bg-orange-100",
      tag: "Export",
    },
    {
      icon: <Zap size={24} className="text-yellow-600" />,
      title: "Instant Insights",
      desc: "From raw data to interactive chart in seconds — no SQL required",
      gradient: "from-yellow-500/10 to-yellow-600/5",
      border: "hover:border-yellow-300",
      iconBg: "bg-yellow-100",
      tag: "Fast",
    },
  ];

  const containerVariants = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.1 } },
  };

  const cardVariants = {
    hidden: { opacity: 0, y: 32, scale: 0.97 },
    visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } },
  };

  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <section className="py-16 sm:py-28 bg-gray-50 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 pointer-events-none">
      </div>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative">
        {/* Header */}
        <FadeIn className="text-center mb-10 sm:mb-16">
          <h2 className="text-2xl sm:text-4xl font-extrabold text-gray-900 mb-4" style={{ fontFamily: "'Sora', sans-serif" }}>
            Everything you need to understand your data
          </h2>
          <p className="text-sm sm:text-lg text-gray-500 max-w-xl mx-auto leading-relaxed">
            Powerful features built for non-technical users who still demand professional-grade insights.
          </p>
        </FadeIn>

        {/* Cards grid */}
        <motion.div
          ref={ref}
          variants={containerVariants}
          initial="hidden"
          animate={inView ? "visible" : "hidden"}
          className="grid sm:grid-cols-2 md:grid-cols-3 gap-5"
        >
          {feats.map((f, i) => (
            <motion.div
              key={i}
              variants={cardVariants}
              whileHover={{ y: -6, transition: { duration: 0.25 } }}
              className={`group relative bg-white border border-gray-100 ${f.border} rounded-2xl p-6 overflow-hidden cursor-default transition-all duration-300 hover:shadow-xl`}
            >
              {/* Gradient bg on hover */}
              <div className={`absolute inset-0 bg-gradient-to-br ${f.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />

              <div className="relative z-10">
                {/* Top row: icon + tag */}
                <div className="flex items-start justify-between mb-5">
                  <motion.div
                    whileHover={{ rotate: [0, -10, 10, 0], transition: { duration: 0.4 } }}
                    className={`w-11 h-11 ${f.iconBg} rounded-xl flex items-center justify-center shadow-sm`}
                  >
                    {f.icon}
                  </motion.div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 bg-gray-100 px-2.5 py-1 rounded-full">
                    {f.tag}
                  </span>
                </div>

                {/* Text */}
                <h3 className="font-bold text-gray-900 text-base mb-2 group-hover:text-gray-900">
                  {f.title}
                </h3>
                <p className="text-sm text-gray-500 leading-relaxed">{f.desc}</p>

                {/* Animated bottom line */}
                <div className="mt-5 h-0.5 w-0 group-hover:w-full bg-gradient-to-r from-blue-400 to-transparent rounded-full transition-all duration-500" />
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};

const Footer = () => (
  <footer className="bg-gray-950 border-t border-gray-800 py-5 sm:py-6">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
      {/* Logo */}
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded-md bg-blue-600 flex items-center justify-center">
          <BarChart2 size={13} className="text-white" />
        </div>
        <span className="text-sm font-bold text-white" style={{ fontFamily: "'Sora', sans-serif" }}>V2V</span>
      </div>

      {/* Center */}
      <p className="text-xs text-gray-500 text-center">
        © 2025 V2V  · The AI Data Analyst for Everyone.
      </p>
    </div>
  </footer>
);

// ── Root ──────────────────────────────────────────────────────────
export default function LandingPage() {
  useEffect(() => {
    const link = document.createElement("link");
    link.href = "https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);
  }, []);

  return (
    <div className="font-sans bg-white text-gray-900 antialiased">
      <Navbar />
      <Hero />
      <HowItWorks />
      <UseCases />
      <Features />
      <Footer />
    </div>
  );
}