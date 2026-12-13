"use client";
import { useEffect, useState } from "react";
import ThemeToggle from "./theme-toggle";

type Profile = { name: string; college: string; department: string; year: string; location: string; skills: string[] };
type Item = { title: string; type: string; url: string; deadline: string; opens?: string; status: string; reason: string; missing: string; org: string; fit: number };
type Draft = { item: Item; subject: string; body: string };

const STAGES = [
  ["Plan", "Reads your resume and writes targeted searches.", "Planning"],
  ["Search", "Runs every query in parallel and collects pages.", "searchWeb"],
  ["Score", "Checks eligibility and rates each item against your profile.", "Checking"],
  ["Verify", "Drops closed and unconfirmed links. Done in code.", "Removed"],
];
const card = "glass rounded-2xl p-4";
const pill = (on: boolean) => `rounded-full border border-light-outline-variant px-4 py-2 text-sm ${on ? "bg-light-on-surface text-light-surface" : ""}`;
const btn = "rounded-xl border border-light-outline-variant px-4 py-2 text-sm";
const primary = "rounded-xl bg-light-primary px-4 py-2 text-sm font-semibold text-light-on-primary disabled:opacity-50";
const field = "w-full rounded-xl border border-light-outline-variant bg-transparent px-3 py-2 text-sm";

async function json(url: string, body: FormData | object) {
  const form = body instanceof FormData;
  const res = await fetch(url, { method: "POST", body: form ? body : JSON.stringify(body), headers: form ? undefined : { "Content-Type": "application/json" } });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const TOOLS: [string, string][] = [["Planning", "planner"], ["searchWeb", "web_search"], ["Checking", "fit_scorer"], ["Removed", "code_check"], ["One batch", "fit_scorer"]];

const calendarLink = (i: Item) => {
  const date = i.deadline || i.opens || new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const d = date.replaceAll("-", "");
  const next = new Date(Date.parse(date) + 864e5).toISOString().slice(0, 10).replaceAll("-", "");
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent((i.deadline ? "Deadline: " : "Check: ") + i.title)}&dates=${d}/${next}&details=${encodeURIComponent(i.url)}`;
};

export default function Home() {
  const [view, setView] = useState<"home" | "working" | "results">("home");
  const [goal, setGoal] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [types, setTypes] = useState<string[]>([]);
  const [place, setPlace] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [finished, setFinished] = useState(false);
  const [editing, setEditing] = useState(false);
  const [steps, setSteps] = useState<{ text: string; failed?: boolean }[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [tab, setTab] = useState("All");
  const [lib, setLib] = useState<{ saved: Item[]; drafts: Draft[]; applied: { item: Item; real: boolean; on: string; to?: string; subject?: string; body?: string; link?: string }[]; profile?: Profile }>({ saved: [], drafts: [], applied: [] });
  const [section, setSection] = useState<"" | "saved" | "drafts" | "applied">("");
  const saved = lib.saved.map((i) => i.url);
  useEffect(() => {
    try {
      const old = localStorage.getItem("applymate");
      if (old) setLib(JSON.parse(old));
    } catch {}
  }, []);
  const keep = (change: (l: typeof lib) => typeof lib) =>
    setLib((l) => {
      const next = change(l);
      try {
        localStorage.setItem("applymate", JSON.stringify(next));
      } catch {}
      return next;
    });
  const toggleSaved = (i: Item) => keep((l) => ({ ...l, saved: l.saved.some((x) => x.url === i.url) ? l.saved.filter((x) => x.url !== i.url) : [...l.saved, i] }));
  const addDraft = (d: Draft) => keep((l) => ({ ...l, drafts: [d, ...l.drafts.filter((x) => x.item.url !== d.item.url)] }));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [to, setTo] = useState("");
  const [me, setMe] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState<{ text: string; link?: string } | null>(null);

  // One press: read resume, build profile, search. No extra clicks.
  async function run() {
    if (!file) return setError("Attach your resume (PDF) first.");
    setError("");
    setSteps([]);
    setItems([]);
    setTab("All");
    setFinished(false);
    setView("working");
    try {
      const bytes = await file.arrayBuffer().catch(() => {
        throw new Error("Could not open that file. Download it to your device, then choose it again.");
      });
      const form = new FormData();
      form.append("resume", new Blob([bytes], { type: "application/pdf" }), file.name);
      const { text } = await json("/api/resume", form);
      const { profile } = await json("/api/profile", { text });
      setProfile(profile);
      keep((l) => ({ ...l, profile }));
      const request = [goal || "opportunities for me", types.length && `Types: ${types.join(", ")}`, place && `Where: ${place}`].filter(Boolean).join(" | ");
      const res = await fetch("/api/search", { method: "POST", body: JSON.stringify({ goal: request, profile }) });
      if (!res.ok || !res.body) throw new Error("Search failed. Try again.");
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const e = JSON.parse(line);
          if (e.type === "step") setSteps((s) => [...s, e]);
          if (e.type === "results") {
            setItems(e.items);
            await sleep(900); // let the last tick show
            setFinished(true);
            await sleep(900);
            setView("results");
          }
          if (e.type === "error") setError(e.text);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  async function openDraft(item: Item) {
    setBusy(item.url);
    setNote(null);
    setError("");
    try {
      const d = await json("/api/draft", { profile: profile ?? lib.profile, item });
      setEditing(false);
      const next = { item, subject: d.subject, body: d.body };
      setDraft(next);
      addDraft(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not write the draft.");
    }
    setBusy("");
  }

  async function send() {
    if (!draft || !file) return;
    setBusy("send");
    setError("");
    const form = new FormData();
    Object.entries({ approved: "yes", to, me, subject: draft.subject, body: draft.body, deadline: draft.item.deadline }).forEach(([k, v]) => form.append(k, v));
    form.append("resume", file);
    try {
      const d = await json("/api/send", form);
      setNote({ text: d.real ? `Email sent.${d.invited ? " Calendar invite sent to you." : ""}` : "Sent to a test inbox, not to a real person.", link: d.preview });
      keep((l) => ({ ...l, drafts: l.drafts.filter((x) => x.item.url !== draft.item.url), applied: [{ item: draft.item, real: d.real, to, subject: draft.subject, body: draft.body, link: d.preview, on: new Date().toLocaleDateString("en-IN") }, ...l.applied] }));
      setDraft(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nothing was sent.");
    }
    setBusy("");
  }

  const reached = STAGES.reduce((n, s, i) => (steps.some((x) => x.text.startsWith(s[2])) ? i : n), 0);
  const stage = finished ? STAGES.length : reached;
  const toggle = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const alert = error && <p role="alert" className="rounded-xl bg-light-error-container p-3 text-sm text-light-on-error-container">{error}</p>;

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <span className="text-lg font-bold"><span className="text-light-primary">●</span> ApplyMate</span>
        <nav className="order-last flex w-full justify-center gap-6 text-sm sm:order-none sm:w-auto">
          {(["", "saved", "drafts", "applied"] as const).map((k) => (
            <button key={k} onClick={() => setSection(k)} className={`capitalize ${section === k ? "font-semibold text-light-primary underline underline-offset-8" : "text-light-on-surface-variant"}`}>
              {k ? `${k} (${lib[k].length})` : "Search"}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          {profile && <span className={`${btn} hidden items-center gap-2 rounded-full sm:flex`}><b className="flex h-6 w-6 items-center justify-center rounded-full bg-light-outline-variant text-xs">{profile.name[0]}</b>{[profile.name, profile.year, profile.department].filter(Boolean).join(" · ")}</span>}
          <ThemeToggle />
        </div>
      </header>

      {!section && view === "home" && (
        <main className="mx-auto max-w-3xl space-y-5 px-4 py-16 text-center">
          <h1 className="text-4xl font-bold sm:text-5xl">Find opportunities that match your profile.</h1>
          <p className="text-light-on-surface-variant">AI discovers scholarships, internships, jobs and hackathons tailored to your skills and goals.</p>
          <form onSubmit={(e) => { e.preventDefault(); run(); }} className={`${card} flex gap-2`}>
            <input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Internships closing in the next 60 days" className="min-w-0 flex-1 bg-transparent px-2 outline-none" />
            <button aria-label="Search" className={primary}>Find matches</button>
          </form>
          <div className="flex flex-wrap justify-center gap-2">
            {["Remote internships", "Scholarships", "Developer jobs", "Hackathons"].map((x) => <button key={x} onClick={() => setGoal(x)} className={`${btn} rounded-full text-light-on-surface-variant`}>{x}</button>)}
          </div>
          <label className="mx-auto flex w-fit cursor-pointer items-center gap-2 rounded-2xl border-2 border-dashed border-light-primary bg-light-primary/10 px-6 py-3 font-semibold text-light-primary transition-transform hover:scale-105">
            {file ? `✅ ${file.name} · Update resume` : "📎 Attach resume (PDF)"}
            <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setError(""); }} />
          </label>
          <p className="flex items-center justify-center gap-2 pt-2 text-sm font-semibold">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M7 12h10M10 18h4" /></svg>
            Filters
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button onClick={() => { setTypes([]); setPlace(""); }} className={pill(!types.length && !place)}>None</button>
            {["Scholarship", "Internship", "Job", "Hackathon"].map((t) => <button key={t} onClick={() => setTypes(toggle(types, t))} className={pill(types.includes(t))}>{t}s</button>)}
            {["India and abroad", "India", "Abroad"].map((p) => <button key={p} onClick={() => setPlace(p)} className={pill(place === p)}>{p}</button>)}
          </div>
          {alert}
        </main>
      )}

      {!section && view === "working" && (
        <main className="mx-auto max-w-5xl px-4 py-8">
          <p className="text-xs font-semibold tracking-widest text-light-primary">APPLYMATE IS WORKING</p>
          <h2 className="mt-1 text-2xl font-bold">{goal || "Opportunities for you"}</h2>
          <div className="mt-3 h-1 rounded bg-light-outline-variant">
            <div className="h-full rounded bg-light-primary transition-all duration-700" style={{ width: `${((stage + 0.5) / (STAGES.length + 0.5)) * 100}%` }} />
          </div>
          <div className="mt-6 grid items-start gap-6 md:grid-cols-2">
            <ol>
              {STAGES.map(([name, info], i) => (
                <li key={name} className={`relative flex gap-3 pb-6 transition-opacity duration-500 ${i > stage ? "opacity-40" : ""}`}>
                  {i < STAGES.length - 1 && <span className={`absolute bottom-0 left-[11px] top-6 w-0.5 transition-colors duration-500 ${i < stage ? "bg-light-primary" : "bg-light-outline-variant"}`} />}
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors duration-300 ${i < stage ? "border-light-primary bg-light-primary text-light-on-primary" : i === stage ? "beat border-light-primary" : "border-light-outline-variant"}`}>{i < stage ? "✓" : ""}</span>
                  <div><p className="font-semibold">{name}</p><p className="text-sm text-light-on-surface-variant">{info}</p></div>
                </li>
              ))}
            </ol>
            <div className={`${card} space-y-2 font-mono text-xs`}>
              <p className="tracking-widest text-light-on-surface-variant">TOOL CALLS</p>
              {steps.map((s, i) => (
                <div key={i} className="fade-up rounded-xl border border-light-outline-variant p-3">
                  <p className={`font-semibold ${s.failed ? "text-light-error" : "text-light-primary"}`}>{TOOLS.find((t) => s.text.startsWith(t[0]))?.[1] ?? "agent"}</p>
                  <p className="mt-1 text-light-on-surface-variant">{s.text.replace(/^searchWeb: /, "")}</p>
                </div>
              ))}
            </div>
          </div>
          {error && <div className="mt-4 space-y-2">{alert}<button className={btn} onClick={() => { setError(""); setView("home"); }}>Back</button></div>}
        </main>
      )}

      {!section && view === "results" && (
        <main className="mx-auto max-w-4xl space-y-4 px-4 py-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">{items.length} opportunities, ranked by fit</h2>
            <button className={`${primary} shrink-0 shadow-lg ring-4 ring-light-primary/25 transition-transform hover:scale-105`} onClick={() => { setGoal(""); setView("home"); }}>＋ New search</button>
          </div>
          <p className="text-sm text-light-on-surface-variant">Fit is an AI estimate. Confirm each deadline on the source page.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[["Total matches", items.length], ["Average match", `${items.length ? Math.round(items.reduce((n, i) => n + i.fit, 0) / items.length) : 0}%`], ["Jobs", items.filter((i) => i.type === "Job").length], ["Scholarships", items.filter((i) => i.type === "Scholarship").length]].map(([label, value]) => (
              <div key={label} className={`${card} rise`}>
                <p className="text-xs text-light-on-surface-variant">{label}</p>
                <p className="text-2xl font-bold">{value}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {["All", "Scholarship", "Internship", "Job", "Hackathon", "Saved"].map((t) => (
              <button key={t} onClick={() => setTab(t)} className={pill(tab === t)}>{t} {items.filter((i) => t === "All" || i.type === t || (t === "Saved" && saved.includes(i.url))).length}</button>
            ))}
          </div>
          {note && <p className={card}>{note.text} {note.link && <a className="text-light-primary underline" href={note.link} target="_blank" rel="noreferrer">View it</a>}</p>}
          {!draft && alert}
          {[...items].sort((a, b) => b.fit - a.fit).filter((i) => tab === "All" || i.type === tab || (tab === "Saved" && saved.includes(i.url))).map((i, n) => (
            <article key={i.url + i.title} style={{ animationDelay: `${n * 110}ms` }} className={`${card} rise flex flex-col gap-4 sm:flex-row`}>
              <div className="shrink-0 text-center">
                <div className="flex h-15 w-15 items-center justify-center rounded-full" style={{ background: `conic-gradient(rgb(var(--primary)) ${i.fit * 3.6}deg, rgb(var(--outline-variant)) 0deg)` }}>
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-light-surface-container-lowest font-bold">{Math.round(i.fit)}</span>
                </div>
                <p className="text-xs text-light-on-surface-variant">match</p>
              </div>
              <div className="min-w-0 flex-1 space-y-1 text-sm">
                <p className="flex items-center gap-2 text-xs">
                  <span className="rounded-md border border-light-outline-variant px-2 py-0.5 font-mono">{i.type.toUpperCase()}</span>
                  <span className={i.status === "Eligible" ? "text-light-primary" : i.status === "Not eligible" ? "text-light-error" : "text-warning"}>{i.status}</span>
                </p>
                <h3 className="text-lg font-semibold">{i.title}</h3>
                <p className="text-light-on-surface-variant">{i.org}</p>
                <p><b className="text-light-primary">Fits </b>{i.reason}</p>
                {i.missing && <p><b className="text-warning">Missing </b>{i.missing}</p>}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a href={i.url} target="_blank" rel="noreferrer" className="rounded-lg border border-light-primary px-3 py-1 text-xs font-semibold text-light-primary">Apply on site ↗</a>
                  <span className="text-xs text-light-on-surface-variant">Source: {i.url.split("/")[2]}</span>
                </div>
              </div>
              <div className="flex shrink-0 flex-col gap-2 sm:w-40">
                <div className="rounded-xl border border-light-outline-variant px-3 py-2">
                  <p className="text-xs text-light-on-surface-variant">{i.deadline ? "Deadline" : "Opens on"}</p>
                  <p className="font-semibold">{i.deadline || i.opens ? new Date(i.deadline || i.opens!).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" }) : "Not stated"}</p>
                  {!i.deadline && <p className="text-xs text-warning">Check it is still open</p>}
                  {i.deadline && <p className="text-xs text-warning">{Math.max(0, Math.ceil((Date.parse(i.deadline) - Date.now()) / 864e5))} days left</p>}
                </div>
                <button className={primary} disabled={!!busy || i.status === "Not eligible"} onClick={() => openDraft(i)}>{busy === i.url ? "Writing…" : "Review draft"}</button>
                <div className="flex gap-2">
                  {<a className={`${btn} flex-1 text-center`} href={calendarLink(i)} target="_blank" rel="noreferrer">Calendar</a>}
                  <button className={`${btn} flex-1`} onClick={() => toggleSaved(i)}>{saved.includes(i.url) ? "Saved ✓" : "Save"}</button>
                </div>
              </div>
            </article>
          ))}
        </main>
      )}

      {section && (
        <main className="mx-auto max-w-3xl space-y-3 px-4 py-8">
          <h2 className="text-2xl font-bold capitalize">{section}</h2>
          {note && <p className={card}>{note.text} {note.link && <a className="underline" href={note.link} target="_blank" rel="noreferrer">View it</a>}</p>}
          {!draft && alert}
          {section !== "applied" && !file && (
            <label className={`${btn} inline-block cursor-pointer`}>
              📎 Attach resume to send emails
              <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
          )}
          {!lib[section].length && <p className={card}>Nothing here yet.</p>}
          {(section === "saved" ? lib.saved : lib[section].map((x) => x.item)).map((i, n) => (
            <div key={i.url + n} className={`${card} rise flex flex-wrap items-center justify-between gap-3`}>
              <div className="min-w-0 flex-1">
                <a href={i.url} target="_blank" rel="noreferrer" className="font-semibold underline">{i.title}</a>
                <p className="text-sm text-light-on-surface-variant">
                  {i.type} · {i.deadline || "deadline not stated"}
                  {section === "applied" && ` · ${lib.applied[n].real ? "Sent" : "Test send"} on ${lib.applied[n].on}`}
                </p>
              </div>
              {section === "drafts" && <button className={primary} disabled={!file} onClick={() => { setEditing(false); setDraft(lib.drafts[n]); }}>{file ? "Open" : "Attach resume first"}</button>}
              {section === "drafts" && <button className={btn} onClick={() => keep((l) => ({ ...l, drafts: l.drafts.filter((x) => x.item.url !== i.url) }))}>Delete</button>}
              {section === "saved" && (
                <div className="flex flex-wrap gap-2">
                  <button className={primary} disabled={!file || !(profile ?? lib.profile) || !!busy} onClick={() => openDraft(i)}>{busy === i.url ? "Writing…" : "Send email"}</button>
                  <a className={btn} href={calendarLink(i)} target="_blank" rel="noreferrer">Calendar</a>
                  <button className={btn} onClick={() => toggleSaved(i)}>Remove</button>
                </div>
              )}
              {section === "applied" && (
                <details className="w-full text-sm">
                  <summary className="cursor-pointer font-semibold text-light-primary">View email</summary>
                  {lib.applied[n].body ? (
                    <div className="mt-2 space-y-2">
                      <p>To: {lib.applied[n].to}<br />Subject: {lib.applied[n].subject}</p>
                      <p className="whitespace-pre-wrap">{lib.applied[n].body}</p>
                      {lib.applied[n].link && <a className="underline" href={lib.applied[n].link} target="_blank" rel="noreferrer">Open in test inbox</a>}
                    </div>
                  ) : (
                    <p className="mt-2">This email was sent before viewing was added.</p>
                  )}
                </details>
              )}
            </div>
          ))}
        </main>
      )}

      {draft && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className={`${card} rise max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto`}>
            <p className="text-xs font-semibold text-warning">NEEDS YOUR YES</p>
            <h3 className="text-xl font-bold">Send this application?</h3>
            <input className={field} value={to} onChange={(e) => setTo(e.target.value)} placeholder="To: recipient email from the source page" />
            <input className={field} value={me} onChange={(e) => setMe(e.target.value)} placeholder="Your email, for the calendar invite" />
            <input className={field} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} aria-label="Subject" />
            <textarea className={field} rows={10} readOnly={!editing} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} aria-label="Message" />
            <p className="text-xs text-light-on-surface-variant">Attachment: {file?.name}. Nothing is sent until you approve.</p>
            {alert}
            <div className="flex justify-end gap-2">
              <button className={btn} onClick={() => { addDraft(draft); setDraft(null); setError(""); }}>Close</button>
              <button className={btn} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit"}</button>
              <button className={primary} disabled={busy === "send"} onClick={send}>{busy === "send" ? "Sending…" : "Approve and send"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
