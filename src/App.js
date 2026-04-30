import { useState, useRef, useEffect } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function Waveform() {
  return (
    <span className="waveform inline-flex items-end gap-[3px] h-6">
      {[0, 80, 160, 240, 320].map((delay, i) => (
        <span key={i} style={{ animationDelay: `${delay}ms`, height: 6 }} />
      ))}
    </span>
  );
}

export default function App() {
  const [tab, setTab] = useState("paste");
  const [pasteContent, setPasteContent] = useState("");
  const [url, setUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);

  const [status, setStatus] = useState("idle");
  const [insights, setInsights] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const utterRef = useRef(null);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  async function fetchURL(rawUrl) {
    const proxy = `https://api.allorigins.win/get?url=${encodeURIComponent(rawUrl)}`;
    const res = await fetch(proxy);
    if (!res.ok) throw new Error("Could not reach the URL. Check it and try again.");
    const json = await res.json();
    const div = document.createElement("div");
    div.innerHTML = json.contents;
    div.querySelectorAll("script,style,nav,footer,header").forEach((n) => n.remove());
    const text = div.innerText || div.textContent || "";
    return text.replace(/\s+/g, " ").trim().slice(0, 12000);
  }

  async function callClaude(content) {
    const res = await fetch("http://localhost:3001/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey.trim(),
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        max_tokens: 900,
        system:
          "You are an insightful editorial analyst. Given a piece of web content, produce a concise analysis structured as:\n\n**Core Argument** — What is the main thesis or claim?\n**Key Ideas** — 3–4 bullet points of the most important ideas.\n**Tone & Style** — What's the writing style and intended audience?\n**Strengths** — What does the content do well?\n**Gaps or Weaknesses** — What is missing or could be improved?\n**Takeaway** — One-sentence summary of what a reader should walk away with.\n\nBe direct, thoughtful, and avoid filler words.",
        messages: [
          {
            role: "user",
            content: `Analyze this content:\n\n${content}`,
          },
        ],
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Claude API error ${res.status}`);
    }
    const data = await res.json();
    return data.choices[0].message.content;

  }

  async function handleAnalyze() {
    if (!apiKey.trim()) {
      setErrorMsg("Paste your Claude API key first.");
      setStatus("error");
      return;
    }

    setInsights("");
    setErrorMsg("");
    setSpeaking(false);
    window.speechSynthesis?.cancel();

    try {
      let content = "";
      if (tab === "url") {
        if (!url.trim()) {
          setErrorMsg("Enter a URL.");
          setStatus("error");
          return;
        }
        setStatus("fetching");
        await sleep(300);
        content = await fetchURL(url.trim());
        if (content.length < 100)
          throw new Error("Not enough text found at that URL.");
      } else {
        if (!pasteContent.trim()) {
          setErrorMsg("Paste some content first.");
          setStatus("error");
          return;
        }
        content = pasteContent.trim();
      }

      setStatus("analyzing");
      const result = await callClaude(content);
      setInsights(result);
      setStatus("done");
    } catch (e) {
      setErrorMsg(e.message || "Something went wrong.");
      setStatus("error");
    }
  }

  function handleSpeak() {
    if (!insights) return;
    if (speaking && !paused) {
      window.speechSynthesis.pause();
      setPaused(true);
      return;
    }
    if (paused) {
      window.speechSynthesis.resume();
      setPaused(false);
      return;
    }
    const plain = insights.replace(/\*\*/g, "").replace(/[#_`]/g, "");
    const utter = new SpeechSynthesisUtterance(plain);
    utter.rate = 0.95;
    utter.pitch = 1;
    utter.onstart = () => { setSpeaking(true); setPaused(false); };
    utter.onend = () => { setSpeaking(false); setPaused(false); };
    utter.onerror = () => { setSpeaking(false); setPaused(false); };
    utterRef.current = utter;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  }

  function handleStop() {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setPaused(false);
  }

  function renderInsights(text) {
    return text.split("\n").map((line, i) => {
      if (!line.trim()) return <div key={i} className="h-3" />;
      const parts = line.split(/\*\*(.*?)\*\*/g);
      const rendered = parts.map((p, j) =>
        j % 2 === 1 ? (
          <span key={j} className="font-semibold text-ink font-serif">
            {p}
          </span>
        ) : (
          p
        )
      );
      const isBullet =
        line.trim().startsWith("•") || line.trim().startsWith("-");
      return (
        <p
          key={i}
          className={`text-[15px] leading-relaxed ${
            isBullet ? "pl-4" : ""
          } text-ink/80`}
        >
          {rendered}
        </p>
      );
    });
  }

  const busy = status === "fetching" || status === "analyzing";

  return (
    <div className="min-h-screen font-sans py-12 px-4">
      <div className="max-w-2xl mx-auto">

        
        <div className="mb-10">
          <p className="font-mono text-xs tracking-[0.25em] text-amber uppercase mb-2">
            Editorial Intelligence
          </p>
          <h1 className="font-serif text-5xl text-ink leading-tight">Lens</h1>
          <p className="mt-2 text-mist text-sm font-mono">
            Drop in a URL or paste text — get a sharp analysis, read aloud.
          </p>
        </div>

        {/*  Claude API Key     */}
        <div className="mb-6">
          <label className="block font-mono text-xs text-mist uppercase tracking-widest mb-1.5">
            Claude API Key
          </label>
          <div className="relative">
            <input
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-ant-api03-..."
              className="w-full bg-cream border border-ink/10 rounded-sm px-4 py-2.5 font-mono text-sm text-ink placeholder-mist/60 focus:border-amber transition-colors"
            />
            <button
              onClick={() => setShowKey(!showKey)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-mist hover:text-ink transition-colors font-mono text-xs"
            >
              {showKey ? "hide" : "show"}
            </button>
          </div>
        </div>

        
        <div className="flex gap-6 mb-4 border-b border-ink/10">
          {["paste", "url"].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`pb-2.5 font-mono text-xs uppercase tracking-widest transition-colors ${
                tab === t ? "tab-active" : "tab-inactive hover:text-ink"
              }`}
            >
              {t === "paste" ? "Paste Text" : "From URL"}
            </button>
          ))}
        </div>

        
        <div className="mb-5">
          {tab === "paste" ? (
            <textarea
              value={pasteContent}
              onChange={(e) => setPasteContent(e.target.value)}
              placeholder="Paste your blog post or article text here…"
              rows={8}
              className="w-full bg-cream border border-ink/10 rounded-sm px-4 py-3 font-sans text-sm text-ink placeholder-mist/60 resize-none focus:border-amber transition-colors leading-relaxed"
            />
          ) : (
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/some-blog-post"
              className="w-full bg-cream border border-ink/10 rounded-sm px-4 py-3 font-mono text-sm text-ink placeholder-mist/60 focus:border-amber transition-colors"
            />
          )}
        </div>

       
        <button
          onClick={handleAnalyze}
          disabled={busy}
          className="w-full bg-ink text-paper font-mono text-xs uppercase tracking-[0.2em] py-3.5 rounded-sm hover:bg-amber transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {busy
            ? status === "fetching"
              ? "Fetching page…"
              : "Analyzing with Claude…"
            : "Analyze Content"}
        </button>

        
        {status === "error" && (
          <div className="mt-4 bg-rust/10 border border-rust/30 rounded-sm px-4 py-3 font-mono text-xs text-rust insight-block">
            ✕ {errorMsg}
          </div>
        )}

        
        {status === "done" && insights && (
          <div className="mt-8 insight-block">
            <div className="flex items-center justify-between mb-4">
              <p className="font-mono text-xs uppercase tracking-widest text-amber">
                Analysis
              </p>
              <div className="flex gap-2 items-center">
                {speaking && <Waveform />}
                <button
                  onClick={handleSpeak}
                  className="font-mono text-xs text-mist hover:text-amber transition-colors flex items-center gap-1.5 border border-ink/10 px-3 py-1.5 rounded-sm hover:border-amber"
                >
                  {speaking && !paused ? "⏸ Pause" : paused ? "▶ Resume" : "▶ Read Aloud"}
                </button>
                {speaking && (
                  <button
                    onClick={handleStop}
                    className="font-mono text-xs text-mist hover:text-rust transition-colors border border-ink/10 px-3 py-1.5 rounded-sm hover:border-rust"
                  >
                    ■ Stop
                  </button>
                )}
              </div>
            </div>

            <div className="bg-cream border border-ink/8 rounded-sm p-6 space-y-1">
              {renderInsights(insights)}
            </div>

            <p className="mt-3 font-mono text-[11px] text-mist/60 text-right">
              Powered by Claude Haiku · Web Speech API
            </p>
          </div>
        )}

        
        <div className="mt-16 border-t border-ink/8 pt-4 flex justify-between items-center">
          <span className="font-mono text-[11px] text-mist/50">Lens v1.0</span>
          <span className="font-mono text-[11px] text-mist/50">
            Your key never leaves the browser
          </span>
        </div>

      </div>
    </div>
  );
}