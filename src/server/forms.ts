import "server-only";
import { z } from "zod";
import type { FormError } from "@/lib/forms";
import { isInGeorgia } from "@/lib/map";
import { FormRejected } from "./form-rejected";
import { discardPhoto, MAX_PHOTO_BYTES, storePhoto } from "./photos";
import { passesChallenge, withinReportLimit } from "./spam-check";

export const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);

export const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? null : value), schema.nullable());

export const coordinate = optional(z.coerce.number());

export function readLocation({ lat, lng }: { lat: number | null; lng: number | null }) {
  if (lat === null || lng === null) return null;
  if (!isInGeorgia({ lat, lng })) throw new FormRejected("locationOutside");
  return { lat, lng };
}

const guardSchema = z.object({
  altcha: z.string().max(2000),
  /** Hidden from people. Only automated spam fills it in. */
  homepage: z.string(),
});

const statusCodes: Partial<Record<FormError, number>> = {
  photoTooLarge: 413,
  tooMany: 429,
  spam: 403,
  tagTaken: 409,
  duplicate: 409,
  unknownId: 404,
  missing: 404,
  emailTaken: 409,
  loginFailed: 401,
  tooManyLogins: 429,
  signedOut: 401,
  forbidden: 403,
  changed: 409,
  undoNewer: 409,
};

/** Browsers always say which site a form comes from. Refuses forms sent from other websites. */
function isFromAnotherSite(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  return !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host");
}

export type SentPhoto = {
  given: boolean;
  /** Saves the photo. It is removed again if the rest of the form fails. */
  store: () => Promise<string | null>;
};

/** The steps every public form goes through: size, valid answers, spam check, hourly limit, then saving. */
export async function handleForm<S extends z.ZodObject, T>(
  request: Request,
  schema: S,
  check: (fields: z.infer<S>) => T,
  save: (data: T, photo: SentPhoto) => Promise<Response>,
  {
    authorize,
    limit = withinReportLimit,
  }: {
    /** Runs before anything else and throws when the person may not use this form. */
    authorize?: () => Promise<void>;
    limit?: (request: Request) => Promise<boolean>;
  } = {},
) {
  let storedPhoto: string | null = null;
  try {
    if (isFromAnotherSite(request)) throw new FormRejected("forbidden");
    await authorize?.();
    if (Number(request.headers.get("content-length") ?? 0) > MAX_PHOTO_BYTES + 100_000) {
      throw new FormRejected("photoTooLarge");
    }
    const form = await request.formData().catch(() => {
      throw new FormRejected("invalid");
    });
    const names = [...Object.keys(schema.shape), ...Object.keys(guardSchema.shape)];
    const raw = Object.fromEntries(names.map((name) => [name, form.get(name) ?? ""]));
    const guard = guardSchema.safeParse(raw);
    const fields = schema.safeParse(raw);
    if (!guard.success || !fields.success) throw new FormRejected("invalid");
    if (guard.data.homepage) throw new FormRejected("spam");
    const data = check(fields.data);

    if (!(await passesChallenge(guard.data.altcha))) throw new FormRejected("spam");
    if (!(await limit(request))) throw new FormRejected("tooMany");

    const entry = form.get("photo");
    const file = entry instanceof File && entry.size > 0 ? entry : null;
    return await save(data, {
      given: Boolean(file),
      store: async () => {
        if (file) storedPhoto = await storePhoto(file);
        return storedPhoto;
      },
    });
  } catch (error) {
    if (storedPhoto) await discardPhoto(storedPhoto);
    if (error instanceof FormRejected) {
      return Response.json({ error: error.code }, { status: statusCodes[error.code] ?? 400 });
    }
    console.error("Could not save a form", error);
    return Response.json({ error: "server" }, { status: 500 });
  }
}
