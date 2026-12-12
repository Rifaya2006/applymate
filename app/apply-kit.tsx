"use client";
import { useState } from "react";
import type { Profile } from "./profile-review";

export type Item = { title: string; type: string; url: string; deadline: string; status: string; reason: string };
type Draft = { to: string; subject: string; body: string; documents: string[] };
const box = "w-full rounded-xl border border-light-outline-variant bg-transparent px-3 py-2 text-sm";
const primary = "rounded-xl bg-light-primary px-4 py-2 text-sm font-medium text-light-on-primary disabled:opacity-50";

function downloadReminder(item: Item) {
  const day = new Date(item.deadline + "T00:00:00Z");
  day.setUTCDate(day.getUTCDate() - 2);
  const date = day.toISOString().slice(0, 10).replaceAll("-", "");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ApplyMate//EN", "BEGIN:VEVENT",
    `UID:${Date.now()}@applymate`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART;VALUE=DATE:${date}`, `SUMMARY:Apply: ${item.title.replace(/[,;\\\n]/g, " ")}`,
    `DESCRIPTION:Deadline ${item.deadline}. ${item.url}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "applymate-reminder.ics";
  a.click();
}

export default function ApplyKit({ item, profile, resume }: { item: Item; profile: Profile; resume: File }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");

  async function call(url: string, init: RequestInit) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, init);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function prepare() {
    const data = await call("/api/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile, item }),
    });
    if (data) setDraft({ ...data, to: "" });
  }

  async function send() {
    if (!draft) return;
    const form = new FormData();
    form.append("approved", "yes");
    form.append("to", draft.to);
    form.append("subject", draft.subject);
    form.append("body", draft.body);
    form.append("resume", resume);
    const data = await call("/api/send", { method: "POST", body: form });
    setAsking(false);
    if (data) setPreview(data.preview);
  }

  const edit = (change: Partial<Draft>) => {
    setDraft((d) => d && { ...d, ...change });
    setAsking(false);
    setPreview("");
  };

  return (
    <div className="mt-3 space-y-3">
      {!draft && <button onClick={prepare} disabled={busy} className={primary}>{busy ? "Writing…" : "Prepare kit"}</button>}

      {draft && (
        <>
          <input value={draft.to} onChange={(e) => edit({ to: e.target.value })} placeholder="Recipient email from the listing" className={box} />
          <input value={draft.subject} onChange={(e) => edit({ subject: e.target.value })} aria-label="Subject" className={box} />
          <textarea value={draft.body} onChange={(e) => edit({ body: e.target.value })} aria-label="Message" rows={10} className={box} />
          <p className="text-sm font-medium">Keep these ready (check the source listing):</p>
          <ul className="list-disc pl-5 text-sm">{draft.documents.map((d) => <li key={d}>{d}</li>)}</ul>

          {!asking && !preview && <button onClick={() => setAsking(true)} className={primary}>Review and approve send</button>}
          {asking && (
            <div className="space-y-2 rounded-xl border-2 border-light-primary p-4 text-sm">
              <p className="font-semibold">Send this email?</p>
              <p>To: {draft.to || "(no recipient yet)"}<br />Subject: {draft.subject}<br />Attachment: {resume.name}</p>
              <p className="max-h-48 overflow-y-auto whitespace-pre-wrap">{draft.body}</p>
              <p className="text-light-on-surface-variant">Test mode: nothing reaches a real inbox.</p>
              <button onClick={send} disabled={busy} className={primary}>{busy ? "Sending…" : "Approve and send"}</button>
              <button onClick={() => setAsking(false)} className="ml-3 underline">Cancel</button>
            </div>
          )}
          {preview && <a href={preview} target="_blank" rel="noreferrer" className="block font-medium text-light-primary">Sent to test inbox. View the email ↗</a>}
        </>
      )}

      {item.deadline && (
        <button onClick={() => confirm(`Download a calendar reminder 2 days before ${item.deadline}?`) && downloadReminder(item)} className="block text-sm underline">
          Add calendar reminder
        </button>
      )}
      {error && <p role="alert" className="text-sm text-light-error">{error}</p>}
    </div>
  );
}
