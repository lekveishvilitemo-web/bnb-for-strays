import { solveChallenge } from "altcha-lib/v1";
import { useState } from "react";
import { formErrors, type FormError } from "@/lib/forms";

export class FormFailed extends Error {
  constructor(readonly code: FormError) {
    super(code);
  }
}

export const failureCode = (failure: unknown): FormError => (failure instanceof FormFailed ? failure.code : "server");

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
    throw new FormFailed("photoInvalid");
  }
}

async function solveSpamCheck() {
  const response = await fetch("/api/challenge", { cache: "no-store" });
  if (!response.ok) throw new FormFailed("server");
  const { algorithm, challenge, salt, signature, maxnumber } = await response.json();
  const solution = await solveChallenge(challenge, salt, algorithm, maxnumber).promise;
  if (!solution) throw new FormFailed("spam");
  return btoa(JSON.stringify({ algorithm, challenge, number: solution.number, salt, signature }));
}

export async function sendForm<T>(url: string, form: FormData): Promise<T> {
  form.set("altcha", await solveSpamCheck());
  const response = await fetch(url, { method: "POST", body: form });
  if (response.ok) return response.json();
  const { error } = await response.json().catch(() => ({ error: "server" }));
  throw new FormFailed(formErrors.includes(error) ? error : "server");
}

/** The sending, error and success states shared by every public form. */
export function useSendForm<T>(url: string) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const [result, setResult] = useState<T | null>(null);

  /** `prepare` returns null to stop without sending, or throws FormFailed to show an error. */
  async function send(prepare: () => FormData | null | Promise<FormData | null>) {
    setError(null);
    setSending(true);
    try {
      const form = await prepare();
      if (form) setResult(await sendForm<T>(url, form));
    } catch (failure) {
      setError(failureCode(failure));
    } finally {
      setSending(false);
    }
  }

  return { sending, error, setError, result, send };
}
