import { extractText, getDocumentProxy } from "unpdf";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  try {
    const file = (await request.formData()).get("resume");
    if (!(file instanceof File)) return fail("Choose a resume first.");
    if (file.size > 4 * 1024 * 1024) return fail("Use a PDF under 4 MB.");

    const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
    const { text } = await extractText(pdf, { mergePages: true });
    if (text.trim().length < 50) {
      return fail("No readable text found. Upload a text PDF, not a scanned image.", 422);
    }
    return Response.json({ text });
  } catch {
    return fail("Could not read that file. Try another PDF.", 422);
  }
}
