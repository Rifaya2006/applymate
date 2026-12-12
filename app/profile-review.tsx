"use client";
import { useState } from "react";
import Workspace from "./workspace";

export type Profile = {
  name: string;
  college: string;
  department: string;
  year: string;
  location: string;
  skills: string[];
};

const FIELDS = ["name", "college", "department", "year", "location"] as const;
const box = "rounded-xl border border-light-outline-variant bg-transparent px-3 py-2";

export default function ProfileReview({ initial, goal, resume }: { initial: Profile; goal: string; resume: File }) {
  const [profile, setProfile] = useState(initial);
  const [skill, setSkill] = useState("");

  function addSkill() {
    const s = skill.trim();
    if (s && !profile.skills.includes(s)) setProfile({ ...profile, skills: [...profile.skills, s] });
    setSkill("");
  }

  return (
    <div className="space-y-4 border-t border-light-outline-variant pt-4">
      <h2 className="text-xl font-semibold">Review your profile</h2>
      <p className="text-sm text-light-on-surface-variant">Fix anything that is wrong or missing.</p>

      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <label key={f} className="text-sm font-medium capitalize">
            {f}
            <input
              value={profile[f]}
              onChange={(e) => setProfile({ ...profile, [f]: e.target.value })}
              placeholder="Not found in resume"
              className={`${box} mt-1 block w-full font-normal`}
            />
          </label>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {profile.skills.map((s) => (
          <button
            key={s}
            type="button"
            aria-label={`Remove ${s}`}
            onClick={() => setProfile({ ...profile, skills: profile.skills.filter((x) => x !== s) })}
            className="rounded-full bg-light-primary-container px-3 py-1 text-sm text-light-on-primary-container"
          >
            {s} ✕
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addSkill()}
          placeholder="Add a skill"
          className={`${box} flex-1`}
        />
        <button type="button" onClick={addSkill} className={box}>Add</button>
      </div>

      <Workspace goal={goal} profile={profile} resume={resume} />
    </div>
  );
}
