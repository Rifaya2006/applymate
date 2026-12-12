"use client";
import { useState } from "react";
import type { Profile } from "./profile-review";
import ApplyKit, { type Item } from "./apply-kit";

type Step = { text: string; failed?: boolean };
const card = "rounded-xl border border-light-outline-variant p-4";

export default function Workspace({ goal, profile, resume }: { goal: string; profile: Profile; resume: File }) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setSteps([]);
    setItems(null);
    setError("");
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal, profile }),
      });
      if (!res.ok || !res.body) throw new Error((await res.json()).error);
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
          if (e.type === "results") setItems(e.items);
          if (e.type === "error") setError(e.text);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 border-t border-light-outline-variant pt-4">
      <button onClick={run} disabled={busy} className="w-full rounded-xl bg-light-primary px-6 py-3 font-medium text-light-on-primary disabled:opacity-50">
        {busy ? "Agent is working…" : "Looks right, find opportunities"}
      </button>

      {(busy || steps.length > 0) && (
        <div className={card}>
          <p className="font-semibold">Agent plan: search, check deadlines, check eligibility</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            {steps.map((s, i) => (
              <li key={i} className={s.failed ? "text-light-error" : ""}>{s.text}</li>
            ))}
          </ol>
        </div>
      )}

      {error && <p role="alert" className="rounded-xl bg-light-error-container p-4 text-sm text-light-on-error-container">{error}</p>}
      {items?.length === 0 && <p className={card}>No open matches found. Try a broader request.</p>}

      {items?.map((i) => (
        <article key={i.url + i.title} className={card}>
          <span className={`rounded-full px-3 py-1 text-xs ${i.status === "Eligible" ? "bg-success-container text-on-success-container" : i.status === "Not eligible" ? "bg-light-error-container text-light-on-error-container" : "bg-warning-container text-on-warning-container"}`}>
            {i.status}
          </span>
          <h3 className="mt-2 font-semibold">{i.title}</h3>
          <p className="text-sm text-light-on-surface-variant">{i.type} · Deadline: {i.deadline || "not stated, check the source"}</p>
          <p className="mt-2 text-sm">{i.reason}</p>
          <a href={i.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-medium text-light-primary">Source listing ↗</a>
          {i.status !== "Not eligible" && <ApplyKit item={i} profile={profile} resume={resume} />}
        </article>
      ))}
    </div>
  );
}
