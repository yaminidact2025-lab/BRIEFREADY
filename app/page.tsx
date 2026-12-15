"use client";
import { useMemo, useState } from "react";
import { Shield, Cloud, Copy, Download, Trash2, Play } from "lucide-react";
import { useBrief } from "@/store/brief-store";
import { audit } from "@/lib/brief";
import { computeReadiness } from "@/lib/scoring";
import { toMarkdown, toHtml, toPlainText, toPdf, type Doc } from "@/lib/export";
import { composeMessage } from "@/lib/questions";
import { parseAiRequirements } from "@/lib/ai";
import { PRIVACY_COPY } from "@/lib/privacy";

const BADGE = { CONFIRMED: "bg-emerald-200 text-emerald-900", UNCLEAR: "bg-yellow-200 text-yellow-900", MISSING: "bg-rose-200 text-rose-900" } as const;
function Gauge({ score }: { score: number }) {
  const color = score >= 75 ? "#16a34a" : score >= 40 ? "#d97706" : "#dc2626"; const c = 2 * Math.PI * 40;
  return <svg viewBox="0 0 100 100" className="h-24 w-24" role="img" aria-label={`Readiness ${score} of 100`}>
    <circle cx="50" cy="50" r="40" fill="none" stroke="#e5e7eb" strokeWidth="10" />
    <circle cx="50" cy="50" r="40" fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} transform="rotate(-90 50 50)" />
    <text x="50" y="56" textAnchor="middle" fontSize="22" fontWeight="700">{score}</text></svg>;
}

export default function Studio() {
  const st = useBrief(); const { result, source, mode, selectedId } = st;
  const [busy, setBusy] = useState(false); const [style, setStyle] = useState<"email" | "slack">("email");
  const [reply, setReply] = useState("");

  function addReply() {
    const text = reply.trim();
    if (!text || busy) return;
    const combined = `${source.trimEnd()}\n\nClient reply: ${text}`;
    st.setSource(combined);
    setReply("");
    analyze(combined);
  }
  const [off, setOff] = useState<Set<string>>(new Set()); const [exportDoc, setExportDoc] = useState<Doc>("brief");
  const score = useMemo(() => (result ? computeReadiness(result.requirements) : null), [result]);

  async function analyze(text: string = source) {
    st.setError(null); setBusy(true);
    try {
      let reqs;
      if (mode === "hosted") {
        const res = await fetch("/api/audit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source: text }) });
        const j = await res.json(); if (!res.ok) throw new Error(j.error);
        reqs = parseAiRequirements(JSON.stringify(j));
      }
      st.setResult(audit(text, reqs)); await st.saveDraft();
    } catch (e) { st.setError(`${(e as Error).message}. Switched nothing — your source is unchanged. Try offline mode.`); }
    setBusy(false);
  }

  const spans = useMemo(() => {
    if (!result) return [];
    const evid = result.requirements.filter((r) => r.status !== "MISSING" && r.endIndex > r.startIndex).sort((a, b) => a.startIndex - b.startIndex);
    const out: { text: string; reqs: typeof evid }[] = []; let pos = 0;
    for (const r of evid) { if (r.startIndex < pos) continue; if (r.startIndex > pos) out.push({ text: result.originalRequest.slice(pos, r.startIndex), reqs: [] }); out.push({ text: result.originalRequest.slice(r.startIndex, r.endIndex), reqs: evid.filter((x) => x.startIndex === r.startIndex && x.endIndex === r.endIndex) }); pos = r.endIndex; }
    out.push({ text: result.originalRequest.slice(pos), reqs: [] }); return out;
  }, [result]);

  const chosen = result?.prioritizedQuestions.filter((q) => !off.has(q.id)) ?? [];
  const message = composeMessage(chosen, style);
  const exportMd = result ? toMarkdown(result, exportDoc, chosen) : "";
  const dl = (name: string, body: string, type: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type })); a.download = name; a.click(); };
  const copyRich = async (md: string) => { const html = toHtml(md); try { await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([toPlainText(md)], { type: "text/plain" }) })]); } catch { await navigator.clipboard.writeText(toPlainText(md)); } };

  <main className="mx-auto min-h-screen max-w-7xl space-y-4 bg-gradient-to-br from-violet-100 via-pink-50 to-amber-100 p-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-semibold">BriefReady <span className="text-sm font-normal text-gray-500">Studio</span></h1>
      <div className="flex items-center gap-2 text-sm">
        <span className={`flex items-center gap-1 rounded-full px-3 py-1 ${mode === "offline" ? "bg-green-100 text-green-800" : "bg-blue-100 text-blue-800"}`} data-testid="mode-badge">{mode === "offline" ? <Shield size={14} /> : <Cloud size={14} />}{PRIVACY_COPY[mode].label}</span>
        <select aria-label="Privacy mode" className="rounded border bg-white px-2 py-1" value={mode} onChange={(e) => { st.setMode(e.target.value as "offline" | "hosted"); if (e.target.value === "hosted") st.loadDraft(); }}>
          <option value="offline">Offline</option><option value="hosted">Hosted AI</option></select>
        <button className="flex items-center gap-1 rounded border bg-white px-2 py-1" onClick={() => st.endSession()}><Trash2 size={14} />End session</button>
      </div>
    </header>
    <p className="text-sm text-gray-600">{PRIVACY_COPY[mode].note}</p>
    {st.error && <p role="alert" className="rounded bg-red-50 p-2 text-sm text-red-800">{st.error}</p>}

    <section className="rounded-xl border-2 border-violet-200 bg-gradient-to-br from-white to-violet-50 p-4 shadow-md">
      <label htmlFor="src" className="mb-1 block text-sm font-medium">Client message</label>
      <textarea id="src" className="h-28 w-full rounded border p-2 text-sm" placeholder="Paste an email, WhatsApp thread or short description" value={source} onChange={(e) => st.setSource(e.target.value)} />
      <div className="mt-2 flex gap-2">
        <button disabled={!source.trim() || busy} onClick={() => analyze()} className="flex items-center gap-1 rounded bg-gradient-to-r from-violet-600 to-pink-500 px-3 py-1.5 text-sm text-white disabled:opacity-40"><Play size={14} />{busy ? "Analyzing" : "Analyze Brief"}</button>
        <button onClick={() => { st.setSource(""); st.setResult(null); }} className="rounded border px-3 py-1.5 text-sm">Clear</button>
      </div>
    </section>

    {result && score && <>
      <section className="rounded-xl border-2 border-violet-200 bg-gradient-to-br from-white to-violet-50 p-4 shadow-md">
        <label htmlFor="reply" className="mb-1 block text-sm font-medium">Add client reply</label>
        <textarea id="reply" className="h-20 w-full rounded border p-2 text-sm" placeholder="Paste the client's answer here" value={reply} onChange={(e) => setReply(e.target.value)} />
        <button disabled={!reply.trim() || busy} onClick={addReply} className="mt-2 rounded bg-gradient-to-r from-violet-600 to-pink-500 px-3 py-1.5 text-sm text-white disabled:opacity-40">{busy ? "Analyzing" : "Add reply and re-analyze"}</button>
      </section>
      <section className="grid gap-4 md:grid-cols-[auto_1fr]">
        <div className="flex items-center gap-4 rounded-xl border-2 border-violet-200 bg-gradient-to-br from-white to-violet-50 p-4 shadow-md">
          <Gauge score={score.score} />
          <div className="text-sm"><div className="font-medium">Scope readiness</div>
            <div><span className="text-green-700">{score.counts.CONFIRMED} confirmed</span> · <span className="text-amber-700">{score.counts.UNCLEAR} unclear</span> · <span className="text-red-700">{score.counts.MISSING} missing</span></div>
            {score.capped && <div className="text-red-700">Capped from {score.uncapped} by blocking issues</div>}</div>
        </div>
        <div className="rounded-xl border bg-white p-4 text-sm shadow-sm">
          <div className="mb-1 font-medium">Dimensions</div>
          <div className="grid grid-cols-2 gap-x-6 sm:grid-cols-5">{Object.entries(score.dimensions).map(([k, v]) => <div key={k}><div className="text-gray-500">{k.replace("_", " ")}</div><div className="font-semibold">{v}</div></div>)}</div>
          {score.blockingIssues.length > 0 && <div className="mt-2 text-red-700">Blocking: {score.blockingIssues.map((b) => `${b.dimension.replace("_", " ")} (${b.status.toLowerCase()})`).join(", ")}</div>}
        </div>
      </section>
      <section className="rounded-xl border-2 border-violet-200 bg-gradient-to-br from-white to-violet-50 p-4 shadow-md">
        <label htmlFor="reply" className="mb-1 block text-sm font-medium">Add client reply</label>
        <textarea id="reply" className="h-20 w-full rounded border p-2 text-sm" placeholder="Paste the client's answer here" value={reply} onChange={(e) => setReply(e.target.value)} />
        <button disabled={!reply.trim() || busy} onClick={addReply} className="mt-2 rounded bg-gradient-to-r from-violet-600 to-pink-500 px-3 py-1.5 text-sm text-white disabled:opacity-40">{busy ? "Analyzing" : "Add reply and re-analyze"}</button>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border-2 border-violet-200 bg-gradient-to-br from-white to-violet-50 p-4 shadow-md">
          <h2 className="mb-2 text-sm font-medium">Source evidence <span className="text-xs text-gray-500">(locked)</span></h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed" data-testid="source">
            {spans.map((s, i) => s.reqs.length ? <mark id={`ev-${s.reqs[0].id}`} key={i} className={`ev ${s.reqs[0].status} ${s.reqs.some((r) => r.id === selectedId) ? "sel" : ""}`} onClick={() => st.select(s.reqs[0].id)}>{s.text}</mark> : <span key={i}>{s.text}</span>)}</p>
          {selectedId && <div className="mt-3 rounded bg-gray-50 p-2 text-sm">{result.requirements.filter((r) => { const sel = result.requirements.find((x) => x.id === selectedId)!; return r.startIndex === sel.startIndex && r.endIndex === sel.endIndex && r.status !== "MISSING"; }).map((r) => <div key={r.id}><span className={`mr-2 rounded px-1.5 text-xs ${BADGE[r.status]}`}>{r.status}</span>{r.briefStatement}</div>)}</div>}
        </div>
        <div className="rounded-xl border-2 border-violet-200 bg-gradient-to-br from-white to-violet-50 p-4 shadow-md">
          <h2 className="mb-2 text-sm font-medium">Requirements</h2>
          <ul className="space-y-1 text-sm">{result.requirements.map((r) => <li key={r.id}>
            <button className={`w-full rounded border p-2 text-left ${selectedId === r.id ? "border-slate-900" : "border-transparent hover:bg-gray-50"}`} onClick={() => { st.select(r.id); document.getElementById(`ev-${r.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>
              <span className={`mr-2 rounded px-1.5 text-xs ${BADGE[r.status]}`}>{r.status}</span>{r.briefStatement}{r.status !== "CONFIRMED" && <span className="ml-1 text-xs text-gray-500">[TBC]</span>}
              {r.ambiguityReason && <div className="text-xs text-gray-500">{r.ambiguityReason}</div>}{r.needsReview && <div className="text-xs text-red-700">Needs human review</div>}</button></li>)}</ul>
          <p className="mt-2 text-xs text-gray-500">A matching quote proves the text exists, not that the status is right. Review each item.</p>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border-2 border-violet-200 bg-gradient-to-br from-white to-violet-50 p-4 shadow-md">
          <h2 className="mb-2 text-sm font-medium">Statement of work (editable)</h2>
          <textarea aria-label="Brief" className="h-72 w-full rounded border p-2 font-mono text-xs" value={result.editableBriefMarkdown} onChange={(e) => st.setBrief(e.target.value)} />
          <h3 className="mt-3 text-sm font-medium">Deliverables checklist</h3>
          <ul className="text-sm">{result.deliverablesChecklist.map((c) => <li key={c.id}><label><input type="checkbox" defaultChecked={c.done} /> {c.label}</label></li>)}</ul>
        </div>
        <div className="space-y-4">
          <div className="rounded-xl border-2 border-violet-200 bg-gradient-to-br from-white to-violet-50 p-4 shadow-md">
            <h2 className="mb-2 text-sm font-medium">Questions for the client</h2>
            <ul className="space-y-2 text-sm">{result.prioritizedQuestions.map((q) => <li key={q.id}>
  <label className="flex gap-2"><input type="checkbox" checked={!off.has(q.id)} onChange={() => setOff((o) => { const n = new Set(o); n.has(q.id) ? n.delete(q.id) : n.add(q.id); return n; })} />
    <span><b>{q.priority}</b> {q.question}<span className="block text-xs text-gray-500">{q.reason}</span></span></label>
  <button className="ml-6 mt-1 flex items-center gap-1 text-xs text-slate-700 underline" onClick={() => navigator.clipboard.writeText(q.question)}><Copy size={12} />Copy question</button>
</li>)}</ul>
              
            <h2 className="mb-2 font-medium">Export</h2>
            <select aria-label="Export document" value={exportDoc} onChange={(e) => setExportDoc(e.target.value as Doc)} className="mb-2 rounded border px-2 py-1"><option value="brief">Project brief</option><option value="questions">Questions</option><option value="checklist">Checklist</option><option value="readiness">Readiness report</option></select>
            <div className="flex flex-wrap gap-2">
              <button className="flex items-center gap-1 rounded border px-2 py-1" onClick={() => dl("brief.md", exportMd, "text/markdown")}><Download size={14} />Markdown</button>
              <button className="rounded border px-2 py-1" onClick={() => copyRich(exportMd)}>Copy rich text</button>
              <button className="rounded border px-2 py-1" onClick={() => navigator.clipboard.writeText(toPlainText(exportMd))}>Copy plain text</button>
              <button className="rounded border px-2 py-1" onClick={() => toPdf(exportMd)}>PDF</button></div>
          </div>
        </div>
      </section>
    </>}
  </main>;
}
