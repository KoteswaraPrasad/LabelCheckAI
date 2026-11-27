import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import useAuth from "../context/useAuth";
import {
  Scan,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Check,
  Crop,
  Type,
  Link as LinkIcon,
  FileCheck2,
  ShieldAlert,
} from "lucide-react";
import Button from "../components/ui/Button";

const SAMPLE_INSPECTIONS = {
  cashews: {
    id: "INS-10428",
    title: "INS-10428 · Salted Cashews",
    productName: "Premium Roasted & Salted Cashews",
    category: "Packaged Food",
    brand: "NutriDelight Foods",
    overallStatus: "needs_attention",
    statusLabel: "Needs Attention",
    rules: [
      {
        code: "Rule 6(1)(a)",
        title: "Product Name Declaration",
        status: "passed",
        detected: "Premium Roasted & Salted Cashews",
        note: "Clearly visible on primary display panel.",
      },
      {
        code: "Rule 6(1)(b)",
        title: "Net Quantity Declaration",
        status: "passed",
        detected: "200 g",
        note: "Standard SI unit 'g' used correctly.",
      },
      {
        code: "Rule 6(1)(c)",
        title: "Retail Sale Price (MRP)",
        status: "needs_attention",
        detected: "₹185.00 (Incl. of all taxes)",
        note: "Unit Sale Price (₹0.93 / g) missing or below minimum font height specification.",
      },
      {
        code: "Rule 9 / FSSAI",
        title: "FSSAI License Number",
        status: "passed",
        detected: "10019022008432",
        note: "Valid 14-digit license number detected on rear panel.",
      },
      {
        code: "Rule 6(1)(d)",
        title: "Name & Complete Address of Manufacturer",
        status: "passed",
        detected: "NutriDelight Foods Pvt Ltd, Plot 42, KIADB Industrial Area, Bengaluru 560066",
        note: "Complete address with PIN code verified.",
      },
    ],
    highlights: [
      { text: "NET WT. 200g", top: "54%", left: "22%", status: "passed" },
      { text: "MRP ₹185.00", top: "68%", left: "62%", status: "attention" },
      { text: "FSSAI: 10019022008432", top: "82%", left: "28%", status: "passed" },
    ],
  },
  facewash: {
    id: "INS-10429",
    title: "INS-10429 · Gentle Aloe Face Cleanser",
    productName: "Soothing Aloe & Tea Tree Face Cleanser",
    category: "Cosmetics & Personal Care",
    brand: "GlowAura Botanicals",
    overallStatus: "passed",
    statusLabel: "Compliance-Ready",
    rules: [
      {
        code: "Rule 6(1)(a)",
        title: "Common or Generic Name",
        status: "passed",
        detected: "Face Cleanser / Face Wash",
        note: "Generic declaration complies with cosmetic rules.",
      },
      {
        code: "Rule 6(1)(b)",
        title: "Net Volume Declaration",
        status: "passed",
        detected: "150 ml",
        note: "Metric volume format verified.",
      },
      {
        code: "Rule 6(1)(c)",
        title: "MRP & Unit Sale Price",
        status: "passed",
        detected: "₹349.00 (₹2.33 / ml)",
        note: "Both MRP and Unit Sale Price compliant.",
      },
      {
        code: "Rule 6(1)(g)",
        title: "Expiry / Best Before",
        status: "passed",
        detected: "Use before 24 months from Mfg Date (03/2026)",
        note: "Manufacturing and shelf life prominently marked.",
      },
      {
        code: "Rule 6(1)(h)",
        title: "Complete Ingredient Declaration",
        status: "passed",
        detected: "Aqua, Aloe Barbadensis Leaf Juice, Melaleuca Alternifolia...",
        note: "Full INCI nomenclature verified.",
      },
    ],
    highlights: [
      { text: "150 ml (Net Vol.)", top: "58%", left: "30%", status: "passed" },
      { text: "MRP: ₹349.00 (₹2.33/ml)", top: "72%", left: "55%", status: "passed" },
      { text: "Mfg: 03/2026", top: "84%", left: "32%", status: "passed" },
    ],
  },
  cleaner: {
    id: "INS-10430",
    title: "INS-10430 · Citrus Floor Disinfectant",
    productName: "Active Citrus Floor Cleaner & Sanitizer",
    category: "Household Cleaning",
    brand: "SparkClean Pro",
    overallStatus: "needs_attention",
    statusLabel: "Needs Attention",
    rules: [
      {
        code: "Rule 6(1)(a)",
        title: "Commodity Identification",
        status: "passed",
        detected: "Floor Cleaner & Disinfectant Surface Cleaner",
        note: "Clear commodity identity.",
      },
      {
        code: "Rule 6(1)(b)",
        title: "Net Quantity Declaration",
        status: "passed",
        detected: "1 L (1000 ml)",
        note: "Standard metric unit declaration.",
      },
      {
        code: "Rule 6(1)(f)",
        title: "Consumer Care Telephone & Email",
        status: "needs_attention",
        detected: "customercare@sparkclean.example",
        note: "Telephone number of designated officer missing from consumer care declaration.",
      },
      {
        code: "Rule 6(1)(c)",
        title: "MRP & Batch Number",
        status: "passed",
        detected: "₹199.00 | Batch: B26-09A",
        note: "Batch number and maximum retail price verified.",
      },
    ],
    highlights: [
      { text: "Net Qty: 1 L", top: "52%", left: "28%", status: "passed" },
      { text: "Cust Care: Phone missing", top: "76%", left: "40%", status: "attention" },
    ],
  },
};

export const LandingPage = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [activeSample, setActiveSample] = useState("cashews");

  const currentSample = SAMPLE_INSPECTIONS[activeSample];

  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-teal-700 selection:text-white font-sans relative overflow-x-hidden">
      {/* Background Grid Pattern & Ambient Glow */}
      <div className="absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none opacity-70" />
      <div className="absolute top-0 right-0 w-[550px] h-[550px] bg-gradient-to-b from-teal-100/40 via-teal-50/20 to-transparent rounded-full blur-3xl pointer-events-none -z-10 transform translate-x-1/3 -translate-y-1/4" />
      <div className="absolute top-48 left-0 w-[400px] h-[400px] bg-gradient-to-r from-teal-50/50 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Top Navbar */}
      <header className="relative z-20 border-b border-slate-100/80 backdrop-blur-md bg-white/80 sticky top-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl bg-teal-700 flex items-center justify-center text-white shadow-md shadow-teal-950/20 group-hover:scale-105 transition-transform duration-200">
              <Scan className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              LabelCheck <span className="text-teal-700 font-extrabold">AI</span>
            </span>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a
              href="#features"
              className="hover:text-slate-900 transition-colors"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-slate-900 transition-colors"
            >
              How It Works
            </a>
            <a
              href="#demo"
              className="hover:text-slate-900 transition-colors"
            >
              Live Demo
            </a>
            <a
              href="#about"
              className="hover:text-slate-900 transition-colors"
            >
              About
            </a>
          </nav>

          {/* Auth Actions */}
          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <Button
                variant="primary"
                onClick={() => navigate("/dashboard")}
                className="bg-teal-700 hover:bg-teal-800 text-white rounded-xl px-4 py-2 font-semibold shadow-xs"
              >
                Go to Dashboard
              </Button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors px-2 py-1.5"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="bg-teal-700 hover:bg-teal-800 text-white font-medium text-sm px-4 py-2 rounded-xl shadow-xs transition-all duration-150 inline-flex items-center"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center sm:text-left">
          {/* Pill Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50/80 border border-teal-200/70 text-teal-800 text-xs font-semibold shadow-2xs mb-8">
            <Sparkles className="w-3.5 h-3.5 text-teal-700" />
            <span>AI-assisted Legal Metrology review</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-slate-900 leading-[1.08]">
            Make Every Product Label{" "}
            <span className="text-teal-700 block sm:inline">
              Compliance-Ready.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mt-6 text-base sm:text-lg lg:text-xl text-slate-600 max-w-3xl leading-relaxed">
            LabelCheck AI reads your pack photos, pulls out every declaration, and
            flags what needs a closer look — so your team reviews faster with
            evidence in hand.
          </p>

          {/* CTA Buttons */}
          <div className="mt-9 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
            <button
              onClick={() => navigate(isAuthenticated ? "/dashboard" : "/register")}
              className="bg-teal-700 hover:bg-teal-800 text-white font-semibold text-base px-6 py-3.5 rounded-xl shadow-sm hover:shadow transition-all inline-flex items-center justify-center gap-2 group cursor-pointer"
            >
              <span>Start inspecting</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>

            <a
              href="#demo"
              className="bg-white hover:bg-slate-50 text-slate-800 font-semibold text-base px-6 py-3.5 rounded-xl border border-slate-300 shadow-2xs hover:shadow-xs transition-all inline-flex items-center justify-center cursor-pointer"
            >
              Try the demo
            </a>
          </div>

          {/* Micro-Disclaimer */}
          <p className="mt-5 text-xs text-slate-500 font-normal">
            An inspection aid — final compliance decisions stay with your qualified reviewers.
          </p>
        </div>

        {/* Browser Inspection Mockup Window */}
        <div id="demo" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-14 sm:mt-20 scroll-mt-24">
          {/* Sample Selector Tabs */}
          <div className="flex items-center justify-center sm:justify-start gap-2 mb-4 overflow-x-auto pb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mr-2 hidden sm:inline">
              Sample Pack:
            </span>
            {[
              { id: "cashews", label: "Packaged Food (Cashews)" },
              { id: "facewash", label: "Cosmetics (Aloe Face Wash)" },
              { id: "cleaner", label: "Household (Disinfectant)" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveSample(tab.id)}
                className={`text-xs font-semibold px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  activeSample === tab.id
                    ? "bg-slate-900 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Main Browser Mockup Container */}
          <div className="relative rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-200/60 overflow-hidden">
            {/* Window Title Bar */}
            <div className="h-12 bg-slate-50 border-b border-slate-200/80 px-4 flex items-center justify-between select-none">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-slate-300" />
                  <div className="w-3 h-3 rounded-full bg-slate-300" />
                  <div className="w-3 h-3 rounded-full bg-slate-300" />
                </div>
                <span className="ml-3 font-mono text-xs font-semibold text-slate-700">
                  {currentSample.title}
                </span>
              </div>

              {/* Status Pill */}
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                    currentSample.overallStatus === "passed"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                      : "bg-amber-50 text-amber-800 border-amber-300"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      currentSample.overallStatus === "passed"
                        ? "bg-emerald-600"
                        : "bg-amber-600"
                    }`}
                  />
                  {currentSample.statusLabel}
                </span>
              </div>
            </div>

            {/* Inspection Workstation Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[500px]">
              {/* Left Column: Packaging Visual with Bounding Overlays */}
              <div className="lg:col-span-5 bg-slate-100/70 p-6 flex flex-col justify-between relative border-b lg:border-b-0 lg:border-r border-slate-200/80">
                {/* Floating Inspection Toolbar */}
                <div className="self-center bg-white/95 backdrop-blur-xs rounded-full border border-slate-200 shadow-md px-3 py-1.5 flex items-center gap-2 text-slate-700 mb-6">
                  <button className="p-1.5 hover:bg-slate-100 rounded-full transition-colors text-teal-700" title="Detect Panels">
                    <Crop className="w-3.5 h-3.5" />
                  </button>
                  <button className="p-1.5 hover:bg-slate-100 rounded-full transition-colors text-slate-600" title="OCR Text">
                    <Type className="w-3.5 h-3.5" />
                  </button>
                  <button className="p-1.5 hover:bg-slate-100 rounded-full transition-colors text-slate-600" title="Link Reference">
                    <LinkIcon className="w-3.5 h-3.5" />
                  </button>
                  <div className="h-3.5 w-px bg-slate-200 mx-0.5" />
                  <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    Needs Attention
                  </span>
                </div>

                {/* Simulated Product Package Graphic */}
                <div className="relative mx-auto my-auto w-64 h-80 rounded-2xl bg-gradient-to-b from-teal-950 to-slate-900 shadow-xl border-2 border-teal-800/40 p-4 flex flex-col justify-between text-white overflow-hidden">
                  {/* Subtle packaging design elements */}
                  <div className="absolute top-0 right-0 w-32 h-32 bg-amber-400/20 rounded-full blur-xl pointer-events-none" />

                  {/* Top Branding */}
                  <div className="relative z-10">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-amber-300 block">
                      {currentSample.brand}
                    </span>
                    <h4 className="text-sm font-extrabold text-white mt-1 leading-snug">
                      {currentSample.productName}
                    </h4>
                  </div>

                  {/* Centered Graphic Icon */}
                  <div className="relative z-10 mx-auto my-auto text-center">
                    <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 mx-auto flex items-center justify-center text-amber-300 shadow-inner">
                      <Scan className="w-8 h-8" />
                    </div>
                  </div>

                  {/* Highlights Overlaid */}
                  {currentSample.highlights.map((h, i) => (
                    <div
                      key={i}
                      style={{ top: h.top, left: h.left }}
                      className={`absolute z-20 px-2 py-1 rounded text-[10px] font-mono font-bold shadow-md border ${
                        h.status === "passed"
                          ? "bg-emerald-500/95 text-white border-emerald-300 ring-2 ring-emerald-400/30"
                          : "bg-amber-400 text-slate-950 border-amber-200 ring-2 ring-amber-500/40 animate-pulse"
                      }`}
                    >
                      {h.text}
                    </div>
                  ))}

                  {/* Bottom Declaration Bar */}
                  <div className="relative z-10 pt-2 border-t border-white/20 text-[9px] font-mono text-slate-300 flex justify-between items-end">
                    <span>Legal Metrology Pack #2026</span>
                    <span className="text-amber-300 font-bold">100% Inspected</span>
                  </div>
                </div>

                <p className="text-[11px] text-center text-slate-400 mt-4">
                  Multi-panel detection with bounding box evidence mapping
                </p>
              </div>

              {/* Right Column: Automated Rule Evaluation Findings */}
              <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between bg-white">
                <div>
                  <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
                    <div>
                      <span className="text-xs font-bold text-teal-700 uppercase tracking-wider block">
                        Legal Metrology Inspection Engine
                      </span>
                      <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                        Mandatory Declarations Checklist
                      </h3>
                    </div>
                    <span className="text-xs text-slate-400 font-mono">
                      Packaged Commodities Rules, 2011
                    </span>
                  </div>

                  {/* Rules Evaluation List */}
                  <div className="space-y-3.5">
                    {currentSample.rules.map((rule, idx) => (
                      <div
                        key={idx}
                        className={`p-3.5 rounded-xl border transition-all ${
                          rule.status === "passed"
                            ? "bg-slate-50/70 border-slate-200/80 hover:border-slate-300"
                            : "bg-amber-50/70 border-amber-200/90 shadow-2xs"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2">
                            {rule.status === "passed" ? (
                              <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                              </div>
                            ) : (
                              <div className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                                <AlertTriangle className="w-3 h-3 stroke-[2.5]" />
                              </div>
                            )}
                            <div>
                              <span className="text-xs font-bold text-slate-800">
                                {rule.title}
                              </span>
                              <span className="text-[11px] font-mono text-slate-400 ml-2">
                                ({rule.code})
                              </span>
                            </div>
                          </div>

                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                              rule.status === "passed"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {rule.status === "passed" ? "Verified" : "Review Required"}
                          </span>
                        </div>

                        {/* Extracted value & finding note */}
                        <div className="mt-2 pl-7">
                          <div className="text-xs font-mono font-medium text-slate-900 bg-white/80 p-1.5 rounded border border-slate-200/60 inline-block">
                            Detected: {rule.detected}
                          </div>
                          <p className="text-xs text-slate-500 mt-1 leading-normal">
                            {rule.note}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bottom Card Footer */}
                <div className="pt-6 mt-6 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <span className="text-xs text-slate-400">
                    Confidence threshold: &gt; 92% • Evidence linked to raw pack photography
                  </span>
                  <button
                    onClick={() => navigate(isAuthenticated ? "/assessments" : "/register")}
                    className="text-xs font-bold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    Inspect your own packages <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid Section */}
      <section id="features" className="py-20 sm:py-28 bg-slate-50 border-y border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold text-teal-700 uppercase tracking-widest">
              Core Capabilities
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-2">
              Built Specifically for Packaged Goods Regulatory Teams
            </h2>
            <p className="mt-3 text-sm text-slate-600">
              Transform slow, manual label proofreading into a streamlined evidence-based inspection workflow.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white rounded-2xl p-7 border border-slate-200 shadow-xs hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-5">
                <Crop className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Multi-Angle Image Ingestion
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Upload up to 5 high-resolution pack angles (front, back, sides, nutritional panels, batch imprint). Cloudinary handles rapid processing and delivery.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-7 border border-slate-200 shadow-xs hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-5">
                <FileCheck2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Legal Metrology Rules Engine
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Evaluates every mandatory declaration: Net Quantity with correct SI units, MRP with inclusive tax phrases, manufacturing & expiry dates, and FSSAI numbers.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-7 border border-slate-200 shadow-xs hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-5">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Conservative Discrepancy Flagging
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Never misidentifies blurred or occluded text as non-compliance. Automatically distinguishes between passed checks, missing items, and manual reviewer flags.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 sm:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold text-teal-700 uppercase tracking-widest">
              Simple 4-Step Workflow
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-2">
              From Product Pack Photo to Verified Compliance
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                step: "01",
                title: "Register Product",
                desc: "Catalog your item with its category (Food, Cosmetics, Electronics, Household).",
              },
              {
                step: "02",
                title: "Upload Photos",
                desc: "Upload clean photos of all panels showing declarations, barcode, and batch stamps.",
              },
              {
                step: "03",
                title: "Automated Vision OCR",
                desc: "AI extracts text, quantities, prices, addresses, and license credentials.",
              },
              {
                step: "04",
                title: "Review & Sign-Off",
                desc: "Review discrepancies against Legal Metrology Rules and finalize your inspection.",
              },
            ].map((item, i) => (
              <div key={i} className="relative p-6 rounded-2xl bg-slate-50 border border-slate-200/80">
                <span className="text-3xl font-extrabold text-teal-700/25 font-mono block mb-3">
                  {item.step}
                </span>
                <h4 className="text-base font-bold text-slate-900">{item.title}</h4>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About & Regulatory Framework Section */}
      <section id="about" className="py-20 bg-slate-950 text-white relative overflow-hidden border-t border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center mb-12">
            <span className="text-xs font-bold text-teal-400 uppercase tracking-widest">
              Regulatory Standards
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-2">
              Engineered Around the Legal Metrology Act, 2009
            </h2>
            <p className="mt-3 text-sm text-slate-300 max-w-2xl mx-auto leading-relaxed">
              In India, packaged commodity labeling is governed by the Legal Metrology (Packaged Commodities) Rules, 2011. Non-compliance leads to penalties and supply chain disruptions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-8">
            <div className="bg-slate-900/90 p-6 rounded-2xl border border-slate-800">
              <h4 className="text-base font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" /> What LabelCheck AI Does
              </h4>
              <ul className="mt-4 space-y-2 text-xs text-slate-300">
                <li>• Verifies presence of mandatory declarations (Name, MRP, Net Qty).</li>
                <li>• Checks compliance of measurement units against standard SI symbols.</li>
                <li>• Highlights missing consumer care details and addresses.</li>
                <li>• Generates persistent audit trails for your legal reviewers.</li>
              </ul>
            </div>

            <div className="bg-slate-900/90 p-6 rounded-2xl border border-slate-800">
              <h4 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-teal-400" /> What Requires Physical Inspection
              </h4>
              <ul className="mt-4 space-y-2 text-xs text-slate-300">
                <li>• Physical gross weight and net fill verification on scales.</li>
                <li>• Exact physical print height (mm) measurement with calibrated calipers.</li>
                <li>• Physical tamper-evident seal and packaging strength testing.</li>
                <li>• Final sign-off stays with certified quality & regulatory professionals.</li>
              </ul>
            </div>
          </div>

          <div className="mt-12 text-center">
            <button
              onClick={() => navigate(isAuthenticated ? "/dashboard" : "/register")}
              className="bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm px-6 py-3 rounded-xl shadow-md transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              Start using LabelCheck AI <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-700 flex items-center justify-center text-white">
              <Scan className="w-4 h-4" />
            </div>
            <span className="font-bold text-base text-slate-900">
              LabelCheck<span className="text-teal-700 font-extrabold">AI</span>
            </span>
            <span className="text-xs text-slate-400 ml-2">
              © {new Date().getFullYear()} LabelCheck AI. All rights reserved.
            </span>
          </div>

          <div className="flex items-center gap-6 text-xs text-slate-500 font-medium">
            <a href="#features" className="hover:text-slate-900 transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 transition-colors">
              How It Works
            </a>
            <a href="#about" className="hover:text-slate-900 transition-colors">
              Legal Framework
            </a>
            <Link to="/login" className="hover:text-slate-900 transition-colors">
              Portal Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
