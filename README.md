# ApplyMate

An AI agent that takes a student from "what can I apply for?" to an application email that is ready to approve.

**Live app:** https://applymate-one.vercel.app

## What you can find

ApplyMate finds **internships, jobs, hackathons and scholarships** in **India and abroad**.

| Filter | Options |
|---|---|
| Opportunity type | Internship, Job, Hackathon, Scholarship |
| Location | India, Abroad, India and abroad |
| None | Search using only your request and resume |

You can choose several opportunity types at once.

## The user and the task

**User:** Renuga, my classmate.
**Task:** find an internship or job that fits her, then prepare the application.

| | Time for one application |
|---|---|
| By hand | 15–30 minutes |
| With ApplyMate | 2–5 minutes |

## What it does

1. You attach a resume (PDF) and say what you want in plain words.
2. The agent builds a profile from the resume.
3. It plans several web searches and runs them in parallel.
4. It checks eligibility, rates the fit and ranks the results, showing each step.
5. **Review draft** writes an application email that you can edit.
6. Nothing is sent until you press **Approve and send**.

It also has calendar reminders, saved items, drafts, sent emails and night mode. These lists and the profile are stored in your browser.

## How it uses AI

| Step | What happens |
|---|---|
| Resume check | Gemini rejects PDFs that are not resumes and extracts the profile |
| Planning | Gemini writes 4–6 search queries from the request and profile |
| Search | Tavily returns web pages |
| Scoring | Gemini reads the pages in batches and judges eligibility and fit |
| Verification | Code removes links that did not come from the search and past deadlines |
| Drafting | Gemini writes the email using only profile and listing facts |

**Tools and APIs:** Gemini, Tavily web search, PDF text extraction (`unpdf`), email (`nodemailer`), Google Calendar links and calendar invites.

## Safety and failure handling

- The send API refuses requests without approval.
- Real email goes only to addresses in `ALLOWED_EMAILS`. Others go to an Ethereal test inbox.
- If `gemini-3.5-flash-lite` fails, profile, planning, scoring and drafting try `gemini-3.1-flash-lite`.
- If one search or scoring batch fails, the others continue and the screen says what failed.
- API keys stay on the server.

Problems found while testing, and the fixes:

- A study material PDF was accepted as a resume. The app now rejects non-resumes.
- A resume picked from Google Drive on a phone showed "Failed to fetch". The app now explains what to do.

## Run it locally

```bash
git clone https://github.com/Rifaya2006/applymate.git
cd applymate
npm install
npm run dev
```

Create `.env.local`:

```
GOOGLE_GENERATIVE_AI_API_KEY=
TAVILY_API_KEY=
# Optional, for real email and calendar invites
GMAIL_USER=
GMAIL_APP_PASSWORD=
ALLOWED_EMAILS=
```

## Built with

Next.js, TypeScript, Tailwind CSS, Vercel AI SDK, Zod and Vercel.

## Known limitations

- Some closed listings can still appear. Check the source page before applying.
- Fit scores and eligibility are AI estimates.
- It does not fill forms on job portals.
- Scanned (image-only) resumes are not supported.
- Some phones cannot upload straight from Google Drive. Download the file first.
- If a listing has no deadline, the calendar link suggests a check 7 days from now.

## AI assistance

I built this with Claude, which wrote most of the code and this README draft. I set up, tested and deployed the app and chose the features. UI ideas came from Google Stitch and a Scout clickable prototype.
