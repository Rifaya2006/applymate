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

  try {
    const account = await nodemailer.createTestAccount();
    const transport = nodemailer.createTransport({
      host: account.smtp.host,
      port: account.smtp.port,
      secure: account.smtp.secure,
      auth: { user: account.user, pass: account.pass },
    });
    const info = await transport.sendMail({
      from: `ApplyMate <${account.user}>`,
      to,
      subject,
      text,
      attachments: [{ filename: resume.name, content: Buffer.from(await resume.arrayBuffer()) }],
    });
    return Response.json({ preview: nodemailer.getTestMessageUrl(info) });
  } catch (e) {
    console.error(e);
    return fail("The test mail server did not respond. Nothing was sent. Try again.", 502);
  }
}
