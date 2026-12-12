"use client";
import { useState } from "react";
import ThemeToggle from "./theme-toggle";
import ProfileReview, { type Profile } from "./profile-review";

export default function Home() {
  const [goal, setGoal] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function readResume() {
    if (!file) return;
    setLoading(true);
    setError("");
    setProfile(null);
    try {
      const body = new FormData();
      // Phones can list cloud files that the browser cannot open, so read it first.
      const bytes = await file.arrayBuffer().catch(() => {
        throw new Error("Could not open that file. Download it to your phone, then choose it again.");
      });
      body.append("resume", new Blob([bytes], { type: "application/pdf" }), file.name);
      const res = await fetch("/api/resume", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const ai = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: data.text }),
      });
      const result = await ai.json();
      if (!ai.ok) throw new Error(result.error);
      setProfile(result.profile);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <header className="flex items-center justify-between border-b border-light-outline-variant px-6 py-3">
        <span className="text-lg font-bold">🎓 ApplyMate</span>
        <ThemeToggle />
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-center text-3xl font-bold sm:text-4xl">
          Find the right internships and scholarships, without the tab chaos.
        </h1>
        <p className="mt-4 text-center text-light-on-surface-variant">
          Say what you need and upload your resume. You approve every send.
        </p>

        <section className="mt-8 space-y-4 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-6 shadow-sm">
          <label className="block">
            <span className="text-sm font-medium">What are you looking for?</span>
            <textarea
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              rows={4}
              placeholder="Paid summer web development internships, remote or in Chennai"
              className="mt-2 w-full rounded-xl border border-light-outline-variant bg-transparent p-4"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium">Resume (PDF, up to 4 MB)</span>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setProfile(null);
                setError("");
              }}
              className="mt-2 block w-full rounded-xl border border-dashed border-light-outline p-4 text-sm"
            />
          </label>

          <button
            onClick={readResume}
            disabled={!file || loading}
            className="w-full rounded-xl bg-light-primary px-6 py-3 font-medium text-light-on-primary disabled:opacity-50"
          >
            {loading ? "Reading your resume…" : "Read my resume"}
          </button>

          {error && (
            <p role="alert" className="rounded-xl bg-light-error-container p-4 text-sm text-light-on-error-container">
              {error}
            </p>
          )}
          {profile && <ProfileReview initial={profile} goal={goal} resume={file!} />}
        </section>
      </main>
    </>
  );
}
