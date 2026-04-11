import { useState, useEffect, useRef } from "react";

// ─── KONFIGURACE SUPABASE ───────────────────────────────────────────────────
const SUPABASE_URL = "https://nzezcgvakywtwwdoxwzb.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im56ZXpjZ3Zha3l3dHd3ZG94d3piIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU5MDU0NTgsImV4cCI6MjA5MTQ4MTQ1OH0.zbfkqsk4ELkVdcl41xXpSu0QRjRijFVcWJR_rCk0mJU";

async function sbFetch(path, opts = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...opts.headers,
    },
    ...opts,
  });
  if (!res.ok) throw new Error(await res.text());
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function getOrCreateUser(email) {
  const rows = await sbFetch(`users?email=eq.${encodeURIComponent(email)}&select=id,email`);
  if (rows?.length) return rows[0];
  const created = await sbFetch("users", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
  return created?.[0];
}

async function saveResult(userId, category, level, correct, question) {
  await sbFetch("quiz_results", {
    method: "POST",
    body: JSON.stringify({ user_id: userId, category, level, correct, question }),
  });
}

async function getUserStats(userId) {
  const rows = await sbFetch(`quiz_results?user_id=eq.${userId}&select=category,correct`);
  return rows || [];
}

// ─── KNOWLEDGE BASE ──────────────────────────────────────────────────────────
const KNOWLEDGE_BASE = `
## n8n Workflow Automatizace
- n8n je open-source workflow nástroj běžící na Node.js (port 5678)
- Typy triggerů: Webhook (HTTP), Schedule (cron), Manual, Event-based (Gmail, Slack...)
- Klíčové nodes: HTTP Request, Code (JS/Python), Set, IF, Switch, Merge, Loop Over Items, Split In Batches, Wait
- AI nodes: AI Agent (ReAct pattern), Chat Model, Memory, Tool, Vector Store, Embeddings
- Self-hosted na Dockeru s PostgreSQL a Nginx reverse proxy
- Dual instance architektura: Instance A (klientská data, GDPR) + Instance B (interní/test)
- N8N_ENCRYPTION_KEY šifruje credentials — kritické zálohovat!
- Error handling: Error Trigger node, continueOnFail, Try/Catch pattern
- Queue mode pro škálování: oddělené worker procesy

## AI Agenti & Prompting
- Modely: claude-3-5-sonnet (kód/analýza), claude-3-haiku (rychlý/levný), gpt-4o, gemini-1.5-pro (1M tokenů context)
- Temperature: 0.0 = deterministický, 0.3-0.7 = vyvážený, 0.8-1.0 = kreativní
- Struktura promptu: Role → Kontext → Příklady → Instrukce → Output format
- Few-shot prompting: 2-3 příklady vstupu/výstupu zlepší konzistenci
- ReAct pattern: Reason → Act → Observe → Reason (agentic loop)
- Memory typy: In-context, Buffer, Summary, Vector (RAG), External DB
- RAG: Dotaz → Embedding → Vektorové vyhledávání → Context → LLM odpověď

## Apify & Web Scraping
- Apify: cloud platforma pro scraping, Actors jsou Docker kontejnery
- Statické stránky: Cheerio (rychlý, levný); Dynamické: Playwright nebo Puppeteer
- Anti-scraping: rate limiting (1-3s delay), User-Agent rotation, proxy rotace, stealth mode
- Apify v n8n: HTTP POST → run Actor → poll/webhook → GET dataset items
- GDPR: osobní data vyžadují právní základ, veřejná data ≠ vždy legální scrapovat

## Technická Infrastruktura
- Hetzner: nejlepší poměr cena/výkon v EU, GDPR compliant (německé právo)
- CX22 (4GB RAM) ~4.5€/měsíc pro n8n single instance
- Docker Compose: n8n + PostgreSQL + Redis (volitelně pro fronty)
- Nginx: reverse proxy, SSL terminace, rate limiting
- VPS hardening: SSH pouze s klíčem, Fail2ban, UFW firewall (22/80/443)

## Cenotvorba & Byznys
- Hybridní model: nízký setup fee + vysoký MRR (Monthly Recurring Revenue — měsíční opakující příjmy)
- Target gross margin: 60-70% pro Robotuj
- Discovery fáze: vždy placená (5-15k Kč), filtruje nezávazné zájemce
- Prioritní vertikály: servisní firmy (HVAC, IT, úklid), účetní kanceláře, střední e-shopy
- ICP: 5-30 zaměstnanců, opakující se manuální procesy, budget 8-20k Kč/měs

## Use Cases z Praxe
- Email automation: Gmail trigger → klasifikace → odpověď → schválení (human-in-the-loop)
- Meeting transcription: Audio → Whisper API ($0.006/min) → Claude → strukturovaný zápis → SharePoint
- Price monitoring: Schedule → Apify scrape → porovnání → alert při změně >5%
- Lead qualification: Formulář → obohacení dat → ICP skóring → CRM + notifikace
- SEO/GEO audit: viditelnost firmy v AI vyhledávačích (ChatGPT, Gemini, Claude, Perplexity)
`;

const CATEGORIES = [
  { id: "n8n",   label: "n8n",       icon: "⚙️", color: "#d8ee36", mod: "MOD_01" },
  { id: "ai",    label: "AI Agenti", icon: "🤖", color: "#59ffd6", mod: "MOD_02" },
  { id: "apify", label: "Apify",     icon: "🕷️", color: "#ffafd3", mod: "MOD_03" },
  { id: "infra", label: "Infra",     icon: "🖥️", color: "#00e0b7", mod: "MOD_04" },
  { id: "biz",   label: "Byznys",    icon: "💼", color: "#fb923c", mod: "MOD_05" },
  { id: "cases", label: "Use Cases", icon: "🚀", color: "#c084fc", mod: "MOD_06" },
];

const CATEGORY_NAMES = {
  n8n: "n8n Workflow Automatizace", ai: "AI Agenti & Prompting",
  apify: "Apify & Web Scraping", infra: "Technická Infrastruktura",
  biz: "Cenotvorba & Byznys", cases: "Use Cases z Praxe",
};

const LEARN_SYSTEM = `Jsi výukový asistent pro agenturu Robotuj.cz specializující se na AI automatizaci.
Znalostní báze: ${KNOWLEDGE_BASE}
Odpověz strukturovaně (plain text, bez markdown #):
1. Krátké vysvětlení konceptu (3-4 věty)
2. "// JAK TO FUNGUJE" — klíčové body s ✦
3. "// PŘÍKLAD Z PRAXE" — konkrétní scénář pro českou automatizační agenturu
4. "// DIAGRAM" — ASCII flow max 6 řádků
5. "// TIP PRO ROBOTUJ" — jeden konkrétní praktický tip
Max 320 slov. Odpovídej VÝHRADNĚ česky.`;

const QUIZ_SYSTEM = `Jsi kvízmaster pro agenturu Robotuj.cz specializující se na AI automatizaci.
Znalostní báze: ${KNOWLEDGE_BASE}
Vygeneruj 1 kvízovou otázku pro kategorii: {CATEGORY} na úrovni {LEVEL}.
{ALREADY_ASKED}
PRAVIDLO ZKRATKY: Za každou zkratkou uveď vysvětlení v závorce při prvním výskytu. Příklady: "RAG (Retrieval Augmented Generation — technika obohacení LLM o externí data)", "MRR (Monthly Recurring Revenue — měsíční opakující příjmy)", "VPS (Virtual Private Server)", "API (Application Programming Interface)", "ICP (Ideal Customer Profile)", "GDPR (General Data Protection Regulation)", "LLM (Large Language Model)", "SSL (Secure Sockets Layer)", "SLA (Service Level Agreement)".
Vrať POUZE validní JSON bez backticks:
{"question":"Otázka česky — zkratky vysvětleny","options":["A) text","B) text","C) text","D) text"],"correct":0,"explanation":"2 věty s praktickým kontextem, zkratky vysvětleny"}
Otázky musí být o reálné práci: implementaci, troubleshooting, byznys rozhodnutí.`;

async function callClaude(system, user) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  const data = await res.json();
  return data.content?.[0]?.text || "";
}

// ─── KOMPONENTY ──────────────────────────────────────────────────────────────

function BottomNav({ active, onNav }) {
  const items = [
    { id: "home", icon: "terminal", label: "LEARN" },
    { id: "quiz", icon: "precision_manufacturing", label: "BUILD" },
    { id: "stats", icon: "analytics", label: "STATS" },
    { id: "system", icon: "settings", label: "SYSTEM" },
  ];
  return (
    <nav style={{ position: "fixed", bottom: 0, left: 0, width: "100%", zIndex: 50, display: "flex", justifyContent: "center", padding: "0 24px 20px" }}>
      <div style={{ background: "rgba(19,19,19,0.92)", backdropFilter: "blur(20px)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: "16px", padding: "8px", display: "flex", gap: "4px" }}>
        {items.map(it => (
          <button key={it.id} onClick={() => onNav(it.id)} style={{
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            width: "64px", height: "56px", borderRadius: "12px", border: "none", cursor: "pointer",
            background: active === it.id ? "#d8ee36" : "transparent",
            color: active === it.id ? "#191e00" : "#71717a",
            transition: "all 0.15s",
          }}>
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>{it.icon}</span>
            <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "8px", fontWeight: 700, letterSpacing: "0.1em", marginTop: "2px" }}>{it.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

function TopBar({ title, onBack, userEmail }) {
  return (
    <header style={{ position: "sticky", top: 0, zIndex: 50, background: "rgba(28,27,27,0.95)", backdropFilter: "blur(12px)", borderBottom: "1px solid rgba(255,255,255,0.05)", padding: "16px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
        {onBack && (
          <button onClick={onBack} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center" }}>
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
        )}
        <span style={{ fontFamily: "'Newsreader',serif", fontStyle: "italic", fontSize: "20px", letterSpacing: "-0.02em", color: "#fff" }}>{title || "ROBOTUJ"}</span>
      </div>
      {userEmail && (
        <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#d8ee36", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Space Grotesk',monospace", fontSize: "11px", fontWeight: 700, color: "#191e00" }}>
          {userEmail[0].toUpperCase()}
        </div>
      )}
    </header>
  );
}

function Dots() {
  return (
    <div style={{ display: "flex", gap: "6px", alignItems: "center", padding: "20px 0" }}>
      {[0, 200, 400].map((d, i) => (
        <div key={i} style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#59ffd6", animation: `pulse 1.2s ${d}ms infinite` }} />
      ))}
    </div>
  );
}

// ─── HLAVNÍ KOMPONENTA ───────────────────────────────────────────────────────

export default function App() {
  const [screen, setScreen] = useState("login");
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginErr, setLoginErr] = useState("");

  const [mode, setMode] = useState("learn");
  const [activeCat, setActiveCat] = useState(null);

  // Learn
  const [learnContent, setLearnContent] = useState("");
  const [learnLoading, setLearnLoading] = useState(false);

  // Quiz
  const [quizLevel, setQuizLevel] = useState("intermediate");
  const [quizQ, setQuizQ] = useState(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [askedQ, setAskedQ] = useState({});

  // Session stats (reset each session, save to Supabase)
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [sessionStreak, setSessionStreak] = useState(0);
  const [sessionHistory, setSessionHistory] = useState([]); // {cat, correct}

  // Results screen
  const [showResults, setShowResults] = useState(false);
  const [allTimeStats, setAllTimeStats] = useState([]);

  const handleLogin = async () => {
    if (!email.includes("@")) { setLoginErr("Zadej platný email."); return; }
    setLoginLoading(true); setLoginErr("");
    try {
      const u = await getOrCreateUser(email);
      setUser(u);
      const stats = await getUserStats(u.id);
      setAllTimeStats(stats);
      setScreen("home");
    } catch (e) {
      setLoginErr("Chyba připojení. Zkontroluj Supabase klíče.");
    }
    setLoginLoading(false);
  };

  const loadLearn = async (catId) => {
    setActiveCat(catId); setScreen("learn");
    setLearnContent(""); setLearnLoading(true);
    try {
      const t = await callClaude(LEARN_SYSTEM, `Nauč mě o: ${CATEGORY_NAMES[catId]}`);
      setLearnContent(t);
    } catch { setLearnContent("Chyba načítání. Zkus znovu."); }
    setLearnLoading(false);
  };

  const loadQuiz = async (catId, level) => {
    setActiveCat(catId); setScreen("quiz");
    setQuizQ(null); setSelected(null); setRevealed(false); setQuizLoading(true);
    const key = `${catId}_${level}`;
    const prev = askedQ[key] || [];
    const antiRepeat = prev.length > 0
      ? `DŮLEŽITÉ — tyto otázky již byly položeny, NESMÍŠ je zopakovat:\n${prev.map((q, i) => `${i + 1}. "${q}"`).join("\n")}\nVygeneruj zcela novou otázku na jiný aspekt.`
      : "";
    const prompt = QUIZ_SYSTEM.replace("{CATEGORY}", CATEGORY_NAMES[catId]).replace("{LEVEL}", level).replace("{ALREADY_ASKED}", antiRepeat);
    try {
      const t = await callClaude(prompt, "Vygeneruj otázku.");
      const q = JSON.parse(t.replace(/```json|```/g, "").trim());
      setQuizQ(q);
      setAskedQ(prev2 => {
        const ex = prev2[key] || [];
        return { ...prev2, [key]: [...ex, q.question].slice(-12) };
      });
    } catch { setQuizQ({ question: "Chyba načítání, zkus znovu.", options: [], correct: 0, explanation: "" }); }
    setQuizLoading(false);
  };

  const handleAnswer = async (idx) => {
    if (revealed) return;
    setSelected(idx); setRevealed(true);
    const isCorrect = idx === quizQ.correct;
    const newTotal = sessionTotal + 1;
    const newCorrect = sessionCorrect + (isCorrect ? 1 : 0);
    const newStreak = isCorrect ? sessionStreak + 1 : 0;
    setSessionTotal(newTotal);
    setSessionCorrect(newCorrect);
    setSessionStreak(newStreak);
    const newHistory = [...sessionHistory, { cat: activeCat, correct: isCorrect }];
    setSessionHistory(newHistory);

    if (user) {
      try { await saveResult(user.id, activeCat, quizLevel, isCorrect, quizQ.question); } catch {}
    }

    if (newTotal % 10 === 0) {
      if (user) {
        try {
          const stats = await getUserStats(user.id);
          setAllTimeStats(stats);
        } catch {}
      }
      setTimeout(() => setShowResults(true), 800);
    }
  };

  // All-time stats computed
  const allTimeTotal = allTimeStats.length;
  const allTimeCorrect = allTimeStats.filter(r => r.correct).length;
  const allTimeAcc = allTimeTotal > 0 ? Math.round((allTimeCorrect / allTimeTotal) * 100) : 0;

  const sessionAcc = sessionTotal > 0 ? Math.round((sessionCorrect / sessionTotal) * 100) : 0;

  // Per-category breakdown for results
  const catBreakdown = CATEGORIES.map(cat => {
    const catHistory = sessionHistory.filter(h => h.cat === cat.id);
    const total = catHistory.length;
    const correct = catHistory.filter(h => h.correct).length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : null;
    return { ...cat, total, correct, pct };
  }).filter(c => c.total > 0);

  // ─── SCREENS ───────────────────────────────────────────────────────────────

  // LOGIN
  if (screen === "login") return (
    <div style={{ minHeight: "100vh", background: "#0A0A0A", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", backgroundImage: "linear-gradient(to right, #1a1a1a 1px, transparent 1px), linear-gradient(to bottom, #1a1a1a 1px, transparent 1px)", backgroundSize: "40px 40px" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Newsreader:ital,wght@1,400;1,700;1,800&family=Inter:wght@400;500;600&family=Space+Grotesk:wght@400;500;700&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap');
        .material-symbols-outlined { font-variation-settings: 'FILL' 0,'wght' 400,'GRAD' 0,'opsz' 24; }
        @keyframes pulse { 0%,80%,100%{opacity:0.2;transform:scale(0.8)} 40%{opacity:1;transform:scale(1)} }
        @keyframes fadeUp { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #0A0A0A; }
        input:focus { outline: none; }
        button { font-family: inherit; cursor: pointer; }
      `}</style>
      <div style={{ width: "100%", maxWidth: "420px", background: "rgba(10,10,10,0.85)", backdropFilter: "blur(8px)", borderLeft: "1px solid #1a1a1a", borderRight: "1px solid #1a1a1a", padding: "40px 32px", animation: "fadeUp 0.4s ease" }}>
        {/* Header */}
        <div style={{ borderBottom: "1px solid #1f1f1f", paddingBottom: "32px", marginBottom: "40px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
            <span style={{ color: "#d8ee36", fontSize: "24px", fontWeight: 700 }}>◈</span>
            <h1 style={{ fontFamily: "'Newsreader',serif", fontStyle: "italic", fontSize: "28px", color: "#fff", letterSpacing: "-0.02em" }}>ROBOTUJ LEARN</h1>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
            <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#3f3f3f", letterSpacing: "0.15em", textTransform: "uppercase" }}>[Status: Online]</span>
            <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#2a2a2a", letterSpacing: "0.1em" }}>AUTH_MODE: SECURE</span>
          </div>
          <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "11px", color: "#59ffd6", textTransform: "uppercase", letterSpacing: "0.2em", fontWeight: 600 }}>Staň se automation expertem</p>
        </div>

        {/* Email input */}
        <div style={{ marginBottom: "16px", position: "relative" }}>
          <label style={{ position: "absolute", top: "-8px", left: "12px", background: "#0A0A0A", padding: "0 8px", fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#52525b", textTransform: "uppercase", letterSpacing: "0.15em", zIndex: 1 }}>identity_v01</label>
          <div style={{ display: "flex", alignItems: "center", background: "#0e0e0e", border: "1px solid #2a2a2a", position: "relative" }}>
            <span className="material-symbols-outlined" style={{ padding: "0 12px", color: "#52525b", fontSize: "18px" }}>alternate_email</span>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleLogin()}
              placeholder="your@email.com"
              style={{ flex: 1, background: "transparent", border: "none", color: "#fff", padding: "18px 0", fontFamily: "'Space Grotesk',monospace", fontSize: "13px" }}
            />
          </div>
          {loginErr && <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "10px", color: "#ffb4ab", marginTop: "8px", letterSpacing: "0.05em" }}>{loginErr}</p>}
        </div>

        <button
          onClick={handleLogin}
          disabled={loginLoading}
          style={{ width: "100%", background: loginLoading ? "#b8c82d" : "#d8ee36", border: "1px solid #d8ee36", color: "#191e00", padding: "18px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: "'Space Grotesk',monospace", fontWeight: 700, fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", transition: "all 0.15s" }}
        >
          <span>{loginLoading ? "Inicializuji..." : "Inicializovat přístup"}</span>
          {!loginLoading && <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>arrow_forward</span>}
        </button>

        {/* Footer info */}
        <div style={{ marginTop: "40px", paddingTop: "24px", borderTop: "1px solid #1a1a1a" }}>
          <div style={{ background: "#0e0e0e", border: "1px solid #1a1a1a", padding: "16px", display: "flex", gap: "16px", alignItems: "flex-start" }}>
            <div style={{ width: "40px", height: "40px", background: "#141414", border: "1px solid #1f1f1f", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <span className="material-symbols-outlined" style={{ color: "#59ffd6", fontSize: "18px" }}>terminal</span>
            </div>
            <div>
              <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#fff", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: "4px" }}>Ready for Deployment?</p>
              <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#52525b", textTransform: "uppercase", letterSpacing: "0.1em", lineHeight: 1.6 }}>Vstupte do světa průmyslové automatizace.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // RESULTS OVERLAY (po 10 otázkách)
  if (showResults) {
    const lastTen = sessionHistory.slice(-10);
    const tenCorrect = lastTen.filter(h => h.correct).length;
    const tenPct = Math.round((tenCorrect / 10) * 100);
    const grade = tenPct >= 80 ? { label: "MASTERED", color: "#59ffd6" } : tenPct >= 60 ? { label: "IN PROGRESS", color: "#d8ee36" } : { label: "CRITICAL", color: "#ffb4ab" };

    return (
      <div style={{ minHeight: "100vh", background: "#131313", fontFamily: "'Inter',sans-serif", paddingBottom: "120px" }}>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Newsreader:ital,wght@1,400;1,700&family=Inter:wght@400;500;600&family=Space+Grotesk:wght@400;500;700&display=swap');
          @import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap');
          .material-symbols-outlined { font-variation-settings: 'FILL' 0,'wght' 400,'GRAD' 0,'opsz' 24; }
          @keyframes fadeUp { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          button { font-family: inherit; cursor: pointer; }
        `}</style>
        <TopBar title="ROBOTUJ" userEmail={user?.email} />
        <main style={{ maxWidth: "480px", margin: "0 auto", padding: "32px 24px", animation: "fadeUp 0.4s ease" }}>

          {/* Hero score */}
          <div style={{ marginBottom: "48px" }}>
            <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "10px", color: "#52525b", textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: "8px" }}>[ SESSION_COMPLETE ]</p>
            <div style={{ display: "flex", alignItems: "baseline", gap: "16px", flexWrap: "wrap" }}>
              <span style={{ fontFamily: "'Newsreader',serif", fontStyle: "italic", fontSize: "clamp(80px,20vw,120px)", lineHeight: 0.85, color: "#fff", letterSpacing: "-0.03em" }}>{tenPct}%</span>
              <span style={{ fontFamily: "'Newsreader',serif", fontStyle: "italic", fontSize: "22px", color: grade.color, textTransform: "uppercase", letterSpacing: "0.05em" }}>{grade.label}</span>
            </div>
            <p style={{ fontFamily: "'Inter',sans-serif", fontSize: "13px", color: "#71717a", marginTop: "24px", lineHeight: 1.7, maxWidth: "340px" }}>
              {tenPct >= 80 ? "Výborný výkon! Tato oblast ti jde. Zkus jiné kategorie." : tenPct >= 60 ? "Dobrý základ. Zaměř se na slabší oblasti níže." : "Doporučujeme projít znovu sekci Nauč mě a opakovat."}
            </p>
          </div>

          {/* Bar chart */}
          <div style={{ background: "#1c1b1b", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "12px", padding: "24px", marginBottom: "24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "20px" }}>
              <div>
                <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#52525b", textTransform: "uppercase", letterSpacing: "0.15em" }}>DISTRIBUCE ODPOVĚDÍ</p>
                <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "11px", color: "#d8ee36", fontWeight: 700, marginTop: "2px" }}>POSLEDNÍCH 10 OTÁZEK</p>
              </div>
              <div style={{ display: "flex", gap: "12px" }}>
                {[["#59ffd6", "SPRÁVNĚ"], ["#353534", "CHYBNĚ"]].map(([c, l]) => (
                  <div key={l} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <div style={{ width: "8px", height: "8px", background: c }} />
                    <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#71717a" }}>{l}</span>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ height: "36px", display: "flex", gap: "4px" }}>
              {lastTen.map((h, i) => (
                <div key={i} style={{ flex: 1, background: h.correct ? "#59ffd6" : "#353534", borderRadius: "2px" }} />
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "12px" }}>
              <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "10px", color: "#59ffd6", fontWeight: 700, letterSpacing: "0.1em" }}>{tenCorrect} SPRÁVNÝCH</span>
              <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "10px", color: "#52525b", fontWeight: 700, letterSpacing: "0.1em" }}>{10 - tenCorrect} CHYBNÝCH</span>
            </div>
          </div>

          {/* Category breakdown */}
          {catBreakdown.length > 0 && (
            <div style={{ marginBottom: "40px" }}>
              <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#52525b", textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: "16px" }}>DETAILNÍ PŘEHLED KATEGORIÍ</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {catBreakdown.map(cat => {
                  const st = cat.pct >= 80 ? { label: "MASTERED", color: "#59ffd6", icon: "check_circle" }
                    : cat.pct >= 60 ? { label: "IN PROGRESS", color: "#d8ee36", icon: "pending" }
                    : { label: "CRITICAL", color: "#ffb4ab", icon: "warning" };
                  return (
                    <div key={cat.id} style={{ background: "#1c1b1b", border: "1px solid rgba(255,255,255,0.04)", borderRadius: "8px", padding: "16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div>
                        <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#3f3f3f", letterSpacing: "0.15em", marginBottom: "4px" }}>[{cat.mod}]</p>
                        <p style={{ fontFamily: "'Newsreader',serif", fontStyle: "italic", fontSize: "18px", color: "#fff" }}>{cat.icon} {cat.label}</p>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
                        <div style={{ textAlign: "right" }}>
                          <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "20px", color: "#fff", lineHeight: 1 }}>{cat.pct}%</p>
                          <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "8px", color: st.color, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: "4px" }}>{st.label}</p>
                        </div>
                        <span className="material-symbols-outlined" style={{ color: st.color, fontSize: "22px", fontVariationSettings: "'FILL' 1" }}>{st.icon}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* All-time stats */}
          <div style={{ background: "#0e0e0e", border: "1px solid #1a1a1a", borderRadius: "8px", padding: "20px", marginBottom: "32px" }}>
            <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#52525b", textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: "16px" }}>CELKOVÁ STATISTIKA ÚČTU</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px" }}>
              {[[allTimeTotal, "Otázek"], [allTimeCorrect, "Správně"], [`${allTimeAcc}%`, "Úspěšnost"]].map(([val, lbl]) => (
                <div key={lbl}>
                  <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "22px", fontWeight: 700, color: "#fff", lineHeight: 1 }}>{val}</p>
                  <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#52525b", textTransform: "uppercase", letterSpacing: "0.1em", marginTop: "4px" }}>{lbl}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <button onClick={() => { setShowResults(false); loadQuiz(activeCat, quizLevel); }} style={{ width: "100%", background: "#d8ee36", border: "none", borderRadius: "12px", padding: "18px", fontFamily: "'Space Grotesk',monospace", fontWeight: 700, fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: "#191e00" }}>
              Pokračovat v kvízu
            </button>
            <button onClick={() => { setShowResults(false); setScreen("home"); }} style={{ width: "100%", background: "#2a2a2a", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "12px", padding: "18px", fontFamily: "'Space Grotesk',monospace", fontWeight: 700, fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: "#fff" }}>
              Změnit kategorii
            </button>
          </div>
        </main>
        <BottomNav active="stats" onNav={() => {}} />
      </div>
    );
  }

  // SHARED STYLES
  const sharedStyle = `
    @import url('https://fonts.googleapis.com/css2?family=Newsreader:ital,wght@1,400;1,700&family=Inter:wght@400;500;600&family=Space+Grotesk:wght@400;500;700&display=swap');
    @import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap');
    .material-symbols-outlined { font-variation-settings: 'FILL' 0,'wght' 400,'GRAD' 0,'opsz' 24; }
    @keyframes pulse { 0%,80%,100%{opacity:0.2;transform:scale(0.8)} 40%{opacity:1;transform:scale(1)} }
    @keyframes fadeUp { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    button { font-family: inherit; cursor: pointer; }
    input:focus { outline: none; }
  `;

  // HOME
  if (screen === "home") return (
    <div style={{ minHeight: "100vh", background: "#131313", fontFamily: "'Inter',sans-serif", paddingBottom: "100px" }}>
      <style>{sharedStyle}</style>
      <TopBar userEmail={user?.email} />
      <main style={{ maxWidth: "480px", margin: "0 auto", padding: "32px 24px", animation: "fadeUp 0.35s ease" }}>

        {/* Welcome */}
        <div style={{ marginBottom: "48px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
            <div style={{ height: "1px", width: "32px", background: "#d8ee36" }} />
            <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "10px", color: "#59ffd6", textTransform: "uppercase", letterSpacing: "0.2em" }}>Authenticated session</span>
          </div>
          <h1 style={{ fontFamily: "'Newsreader',serif", fontStyle: "italic", fontSize: "48px", color: "#fff", lineHeight: 1, letterSpacing: "-0.02em", marginBottom: "8px" }}>Vítej zpět,</h1>
          <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "14px", color: "rgba(216,238,54,0.7)", letterSpacing: "-0.01em" }}>{user?.email}</p>
        </div>

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px", marginBottom: "40px" }}>
          {[[allTimeTotal, "Otázky", "ID_QUE_01"], [allTimeCorrect, "Správně", "ID_COR_02"], [`${allTimeAcc}%`, "Úspěšnost", "ID_PER_03"]].map(([val, lbl, id]) => (
            <div key={lbl} style={{ background: "#1c1b1b", border: "1px solid rgba(255,255,255,0.05)", borderRadius: "12px", padding: "20px 16px" }}>
              <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#52525b", textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: "8px" }}>{lbl}</p>
              <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
                <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "28px", fontWeight: 700, color: "#fff", lineHeight: 1 }}>{val}</span>
                <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "8px", color: "rgba(216,238,54,0.2)" }}>{id}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Mode buttons */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "40px" }}>
          <button onClick={() => setMode("learn")} style={{ background: mode === "learn" ? "#d8ee36" : "#2a2a2a", border: mode === "learn" ? "none" : "1px solid rgba(255,255,255,0.05)", borderRadius: "12px", padding: "24px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", transition: "all 0.15s", color: mode === "learn" ? "#191e00" : "#fff" }}>
            <div style={{ textAlign: "left" }}>
              <p style={{ fontFamily: "'Newsreader',serif", fontStyle: "italic", fontSize: "24px", fontWeight: 700, lineHeight: 1 }}>Nauč mě</p>
              <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", opacity: 0.6, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: "4px" }}>START_LEARNING.EXE</p>
            </div>
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>arrow_forward</span>
          </button>
          <button onClick={() => setMode("quiz")} style={{ background: mode === "quiz" ? "#d8ee36" : "#2a2a2a", border: mode === "quiz" ? "none" : "1px solid rgba(255,255,255,0.05)", borderRadius: "12px", padding: "24px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", transition: "all 0.15s", color: mode === "quiz" ? "#191e00" : "#fff" }}>
            <div style={{ textAlign: "left" }}>
              <p style={{ fontFamily: "'Newsreader',serif", fontStyle: "italic", fontSize: "24px", fontWeight: 700, lineHeight: 1 }}>Kvíz</p>
              <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", opacity: 0.6, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: "4px" }}>INIT_CHALLENGE.SH</p>
            </div>
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>arrow_forward</span>
          </button>
        </div>

        {/* Category grid */}
        <div style={{ marginBottom: "8px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "20px" }}>
            <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "10px", color: "#52525b", textTransform: "uppercase", letterSpacing: "0.25em", whiteSpace: "nowrap" }}>Modules // Training Matrix</p>
            <div style={{ flex: 1, height: "1px", background: "rgba(255,255,255,0.04)" }} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            {CATEGORIES.map(cat => (
              <div key={cat.id} onClick={() => mode === "learn" ? loadLearn(cat.id) : loadQuiz(cat.id, quizLevel)}
                style={{ background: "#0e0e0e", border: `1px solid rgba(255,255,255,0.04)`, borderLeft: `3px solid ${cat.color}`, borderRadius: "12px", padding: "24px 20px", cursor: "pointer", position: "relative", transition: "background 0.15s" }}>
                <div style={{ position: "absolute", top: "12px", right: "12px", fontFamily: "'Space Grotesk',monospace", fontSize: "8px", color: "#2a2a2a" }}>{cat.mod} // STABLE</div>
                <span className="material-symbols-outlined" style={{ color: cat.color, fontSize: "28px", marginBottom: "16px", display: "block" }}>
                  {cat.id === "n8n" ? "settings_input_component" : cat.id === "ai" ? "smart_toy" : cat.id === "apify" ? "web" : cat.id === "infra" ? "dns" : cat.id === "biz" ? "business_center" : "rocket_launch"}
                </span>
                <p style={{ fontFamily: "'Newsreader',serif", fontStyle: "italic", fontSize: "20px", color: "#fff", marginBottom: "6px" }}>{cat.icon} {cat.label}</p>
                <p style={{ fontFamily: "'Inter',sans-serif", fontSize: "11px", color: "#52525b", lineHeight: 1.5 }}>
                  {cat.id === "n8n" ? "Workflow automation" : cat.id === "ai" ? "LLM orchestration" : cat.id === "apify" ? "Web scraping" : cat.id === "infra" ? "Cloud architecture" : cat.id === "biz" ? "Monetization & ROI" : "Real-world use cases"}
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>
      <BottomNav active="home" onNav={(id) => { if (id === "stats") setShowResults(true); }} />
    </div>
  );

  // LEARN
  if (screen === "learn") return (
    <div style={{ minHeight: "100vh", background: "#131313", fontFamily: "'Inter',sans-serif", paddingBottom: "140px" }}>
      <style>{sharedStyle}</style>
      <TopBar title={`${CATEGORIES.find(c => c.id === activeCat)?.icon} ${CATEGORIES.find(c => c.id === activeCat)?.label}`} onBack={() => setScreen("home")} userEmail={user?.email} />
      <main style={{ maxWidth: "480px", margin: "0 auto", padding: "24px", animation: "fadeUp 0.35s ease" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "24px" }}>
          <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "11px", fontWeight: 700, color: "#59ffd6", textTransform: "uppercase", letterSpacing: "0.15em" }}>[{CATEGORIES.find(c => c.id === activeCat)?.mod}]</span>
          <div style={{ flex: 1, height: "1px", background: "rgba(255,255,255,0.05)" }} />
          <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "11px", color: "#3f3f3f", textTransform: "uppercase", letterSpacing: "0.15em" }}>AUTOMATION_CORE</span>
        </div>

        <article style={{ background: "#0e0e0e", borderRadius: "16px", padding: "28px", border: "1px solid rgba(255,255,255,0.04)", marginBottom: "16px" }}>
          <h2 style={{ fontFamily: "'Newsreader',serif", fontStyle: "italic", fontSize: "28px", color: "#fff", marginBottom: "28px", lineHeight: 1.2 }}>
            {CATEGORY_NAMES[activeCat]}
          </h2>
          {learnLoading ? (
            <div>
              <div style={{ background: "rgba(28,27,27,0.5)", borderRadius: "10px", padding: "20px", borderLeft: "2px solid rgba(89,255,214,0.3)", marginBottom: "20px" }}>
                <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "10px", color: "#59ffd6", textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: "12px" }}>// GENEROVÁNÍ MODULU</p>
                <Dots />
              </div>
            </div>
          ) : (
            <div style={{ fontFamily: "'Inter',sans-serif", fontSize: "13.5px", lineHeight: 1.8, color: "#a3a3a3", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{learnContent}</div>
          )}
        </article>
      </main>

      {/* Fixed bottom actions */}
      <div style={{ position: "fixed", bottom: "80px", left: 0, right: 0, padding: "16px 24px", background: "rgba(19,19,19,0.92)", backdropFilter: "blur(16px)", borderTop: "1px solid rgba(255,255,255,0.05)", zIndex: 40, maxWidth: "480px", margin: "0 auto" }}>
        <div style={{ display: "flex", gap: "10px" }}>
          <button onClick={() => loadLearn(activeCat)} style={{ flex: 1, padding: "14px", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px", background: "transparent", color: "#a3a3a3", fontFamily: "'Space Grotesk',monospace", fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>refresh</span>
            Jiný výklad
          </button>
          <button onClick={() => loadQuiz(activeCat, quizLevel)} style={{ flex: 1, padding: "14px", background: "#d8ee36", border: "none", borderRadius: "10px", color: "#191e00", fontFamily: "'Space Grotesk',monospace", fontSize: "10px", fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
            Kvíz
            <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>arrow_forward</span>
          </button>
        </div>
      </div>
      <BottomNav active="home" onNav={(id) => { if (id === "home") setScreen("home"); }} />
    </div>
  );

  // QUIZ
  if (screen === "quiz") return (
    <div style={{ minHeight: "100vh", background: "#131313", fontFamily: "'Inter',sans-serif", paddingBottom: "100px" }}>
      <style>{sharedStyle}</style>
      <TopBar title={`${CATEGORIES.find(c => c.id === activeCat)?.icon} ${CATEGORIES.find(c => c.id === activeCat)?.label}`} onBack={() => setScreen("home")} userEmail={user?.email} />
      <main style={{ maxWidth: "480px", margin: "0 auto", padding: "24px", animation: "fadeUp 0.3s ease" }}>

        {/* Level pills */}
        <div style={{ display: "flex", gap: "8px", marginBottom: "20px", overflow: "auto" }}>
          {[["beginner", "Začátečník"], ["intermediate", "Pokročilý"], ["advanced", "Expert"]].map(([l, lbl]) => (
            <button key={l} onClick={() => { setQuizLevel(l); loadQuiz(activeCat, l); }} style={{
              flexShrink: 0, padding: "8px 20px", borderRadius: "9999px", border: quizLevel === l ? "none" : "1px solid rgba(255,255,255,0.1)",
              background: quizLevel === l ? "#d8ee36" : "#1c1b1b", color: quizLevel === l ? "#191e00" : "#71717a",
              fontFamily: "'Space Grotesk',monospace", fontSize: "10px", fontWeight: quizLevel === l ? 700 : 400, textTransform: "uppercase", letterSpacing: "0.1em"
            }}>{lbl}</button>
          ))}
        </div>

        {/* Score row */}
        <div style={{ background: "#0e0e0e", borderRadius: "12px", padding: "16px", marginBottom: "20px", border: "1px solid rgba(255,255,255,0.04)", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "3px", background: "#59ffd6" }} />
          {[
            ["Správně", `${sessionCorrect}/${sessionTotal}`, "#fff"],
            ["🔥 Streak", String(sessionStreak).padStart(2, "0"), "#59ffd6"],
            ["Session %", `${sessionAcc}%`, "#d8ee36"],
          ].map(([lbl, val, c]) => (
            <div key={lbl} style={{ textAlign: lbl === "Session %" ? "right" : lbl === "🔥 Streak" ? "center" : "left", padding: "0 8px", borderRight: lbl !== "Session %" ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
              <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#52525b", textTransform: "uppercase", letterSpacing: "0.15em", marginBottom: "4px" }}>{lbl}</p>
              <p style={{ fontFamily: "'Newsreader',serif", fontStyle: "italic", fontSize: "20px", fontWeight: 700, color: c }}>{val}</p>
            </div>
          ))}
        </div>

        {quizLoading ? (
          <div style={{ background: "#0e0e0e", borderRadius: "16px", padding: "32px", border: "1px solid rgba(255,255,255,0.04)" }}>
            <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "10px", color: "#52525b", textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: "16px" }}>Generování otázky</p>
            <Dots />
          </div>
        ) : quizQ ? (
          <div style={{ animation: "fadeUp 0.25s ease" }}>
            {/* Question card */}
            <div style={{ background: "#1c1b1b", borderRadius: "16px", padding: "24px", marginBottom: "16px", border: "1px solid rgba(255,255,255,0.04)", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", top: 0, left: 0, bottom: 0, width: "4px", background: "#d8ee36" }} />
              <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "10px", color: "#d8ee36", letterSpacing: "0.2em", fontWeight: 700, marginBottom: "12px" }}>
                [{CATEGORIES.find(c => c.id === activeCat)?.mod} / Q-{String(sessionTotal + 1).padStart(2, "0")}]
              </p>
              <p style={{ fontFamily: "'Newsreader',serif", fontStyle: "italic", fontSize: "22px", color: "#fff", lineHeight: 1.35 }}>{quizQ.question}</p>
            </div>

            {/* Options */}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "16px" }}>
              {quizQ.options?.map((opt, idx) => {
                let bg = "#1c1b1b", border = "1px solid rgba(255,255,255,0.04)", color = "#e5e2e1", icon = null;
                if (revealed) {
                  if (idx === quizQ.correct) { bg = "rgba(89,255,214,0.05)"; border = "2px solid #59ffd6"; color = "#59ffd6"; icon = "check_circle"; }
                  else if (idx === selected) { bg = "rgba(255,180,171,0.08)"; border = "1px solid rgba(255,180,171,0.4)"; color = "rgba(255,180,171,0.9)"; icon = "close"; }
                } else if (idx === selected) { border = "1px solid rgba(216,238,54,0.5)"; color = "#d8ee36"; }
                return (
                  <button key={idx} onClick={() => handleAnswer(idx)} style={{ width: "100%", textAlign: "left", background: bg, border, borderRadius: "12px", padding: "16px", display: "flex", alignItems: "center", justifyContent: "space-between", transition: "all 0.12s", cursor: revealed ? "default" : "pointer" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1 }}>
                      {icon && <span className="material-symbols-outlined" style={{ color, fontSize: "18px", fontVariationSettings: icon === "check_circle" ? "'FILL' 1" : "'wght' 600", flexShrink: 0 }}>{icon}</span>}
                      <span style={{ fontFamily: "'Inter',sans-serif", fontSize: "13px", color, lineHeight: 1.5 }}>{opt}</span>
                    </div>
                    <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "10px", color: revealed ? color : "#3f3f3f", fontWeight: 700, marginLeft: "8px", flexShrink: 0 }}>0{idx + 1}</span>
                  </button>
                );
              })}
            </div>

            {/* Explanation */}
            {revealed && (
              <>
                <div style={{ background: "#0e0e0e", borderLeft: "3px solid rgba(216,238,54,0.5)", borderRadius: "0 12px 12px 0", padding: "20px", marginBottom: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
                    <span className="material-symbols-outlined" style={{ color: "#d8ee36", fontSize: "18px" }}>lightbulb</span>
                    <span style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "9px", color: "#d8ee36", textTransform: "uppercase", letterSpacing: "0.2em", fontWeight: 700 }}>Vysvětlení</span>
                  </div>
                  <p style={{ fontFamily: "'Inter',sans-serif", fontSize: "13px", color: "#a3a3a3", lineHeight: 1.7, fontStyle: "italic", borderLeft: "1px solid rgba(255,255,255,0.06)", paddingLeft: "16px" }}>{quizQ.explanation}</p>
                </div>
                {sessionTotal % 10 === 0 && (
                  <div style={{ background: "rgba(216,238,54,0.08)", border: "1px solid rgba(216,238,54,0.2)", borderRadius: "10px", padding: "12px 16px", marginBottom: "12px", textAlign: "center" }}>
                    <p style={{ fontFamily: "'Space Grotesk',monospace", fontSize: "10px", color: "#d8ee36", textTransform: "uppercase", letterSpacing: "0.15em" }}>🎯 Výsledky se načítají...</p>
                  </div>
                )}
                <button onClick={() => loadQuiz(activeCat, quizLevel)} style={{ width: "100%", background: "#d8ee36", border: "none", borderBottom: "3px solid rgba(25,30,0,0.25)", borderRadius: "12px", padding: "18px", fontFamily: "'Space Grotesk',monospace", fontWeight: 700, fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: "#191e00", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
                  DALŠÍ OTÁZKA
                  <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>arrow_forward</span>
                </button>
              </>
            )}
          </div>
        ) : null}
      </main>
      <BottomNav active="quiz" onNav={(id) => { if (id === "home") setScreen("home"); }} />
    </div>
  );

  return null;
}
