import nodemailer from "nodemailer";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

// Test mode only: Ethereal shows a preview and never delivers to a real inbox.
export async function POST(request: Request) {
  const form = await request.formData();
  if (form.get("approved") !== "yes") return fail("Approve the email before sending.", 403);

  const to = String(form.get("to") ?? "").trim();
  const subject = String(form.get("subject") ?? "").trim();
  const text = String(form.get("body") ?? "").trim();
  const resume = form.get("resume");
  if (!/^\S+@\S+\.\S+$/.test(to)) return fail("Enter a valid recipient email.");
  if (!subject || !text) return fail("Subject and message cannot be empty.");
  if (!(resume instanceof File) || resume.size > 4 * 1024 * 1024) return fail("Attach a resume under 4 MB.");

  // Real sending only to addresses you list in ALLOWED_EMAILS; otherwise a test inbox.
  const { GMAIL_USER, GMAIL_APP_PASSWORD, ALLOWED_EMAILS = "" } = process.env;
  const allowed = ALLOWED_EMAILS.toLowerCase().split(",").map((x) => x.trim());
  const me = String(form.get("me") ?? "").trim().toLowerCase();
  const real = Boolean(GMAIL_USER && GMAIL_APP_PASSWORD) && allowed.includes(to.toLowerCase());

  try {
    const test = real ? null : await nodemailer.createTestAccount();
    const transport = nodemailer.createTransport(
      test
        ? { ...test.smtp, auth: { user: test.user, pass: test.pass } }
        : { service: "gmail", auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } },
    );
    const from = test ? test.user : GMAIL_USER!;
    const info = await transport.sendMail({
      from: `ApplyMate <${from}>`,
      to,
      subject,
      text,
      attachments: [{ filename: resume.name, content: Buffer.from(await resume.arrayBuffer()) }],
    });

    // A calendar invite to the student, so no file has to be imported by hand.
    let invited = false;
    const deadline = String(form.get("deadline") ?? "");
    if (real && allowed.includes(me) && /^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      const day = deadline.replaceAll("-", "");
      const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ApplyMate//EN", "METHOD:REQUEST",
        "BEGIN:VEVENT", `UID:${Date.now()}@applymate`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
        `DTSTART;VALUE=DATE:${day}`, `SUMMARY:Deadline: ${subject.replace(/[,;\\\n]/g, " ")}`,
        `ORGANIZER:mailto:${from}`, `ATTENDEE:mailto:${me}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
      await transport
        .sendMail({ from, to: me, subject: "Application deadline", icalEvent: { method: "REQUEST", content: ics } })
        .then(() => (invited = true))
        .catch(console.error);
    }
    return Response.json({ preview: test ? nodemailer.getTestMessageUrl(info) : "", real, invited });
  } catch (e) {
    console.error(e);
    return fail("The mail server did not accept the message. Check and try again.", 502);
  }
}
