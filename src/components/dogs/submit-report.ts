import { solveChallenge } from "altcha-lib/v1";
import type { ReportError, ReportResult } from "@/lib/dogs";
import { reportErrors } from "@/lib/dogs";

export class ReportFailed extends Error {
  constructor(readonly code: ReportError) {
    super(code);
  }
}

/** Shrinks a photo in the browser. Vercel accepts at most 4.5 MB per upload. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) throw new Error();
    return blob;
  } catch {
    throw new ReportFailed("photoInvalid");
  }
}

async function solveSpamCheck() {
  const response = await fetch("/api/challenge", { cache: "no-store" });
  if (!response.ok) throw new ReportFailed("server");
  const { algorithm, challenge, salt, signature, maxnumber } = await response.json();
  const solution = await solveChallenge(challenge, salt, algorithm, maxnumber).promise;
  if (!solution) throw new ReportFailed("spam");
  return btoa(JSON.stringify({ algorithm, challenge, number: solution.number, salt, signature }));
}

export async function submitReport(form: FormData): Promise<ReportResult> {
  form.set("altcha", await solveSpamCheck());
  const response = await fetch("/api/dogs", { method: "POST", body: form });
  if (response.ok) return response.json();
  const { error } = await response.json().catch(() => ({ error: "server" }));
  throw new ReportFailed(reportErrors.includes(error) ? error : "server");
}
