import { z } from "zod";
import { genders, parseIdentifier, statuses, type ReportError } from "@/lib/dogs";
import { isInGeorgia } from "@/lib/map";
import { assertComplete, findDog, ReportRejected, saveDogReport, type DogReport } from "@/server/dogs";
import { discardPhoto, MAX_PHOTO_BYTES, storePhoto } from "@/server/photos";
import { passesChallenge, withinReportLimit } from "@/server/spam-check";

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? null : value), schema.nullable());

const formSchema = z.object({
  identifier: text(60),
  addedTag: text(60),
  breed: text(80),
  description: text(600),
  temperament: text(200),
  health: text(600),
  comments: text(600),
  areaName: text(120),
  gender: optional(z.enum(genders)),
  status: optional(z.enum(statuses)),
  lat: optional(z.coerce.number()),
  lng: optional(z.coerce.number()),
  altcha: z.string().max(2000),
  /** Hidden from people. Only automated spam fills it in. */
  homepage: z.string(),
});

const statusCodes: Partial<Record<ReportError, number>> = {
  photoTooLarge: 413,
  tooMany: 429,
  spam: 403,
  tagTaken: 409,
  unknownId: 404,
};

function readReport(input: z.infer<typeof formSchema>): DogReport {
  const identifier = input.identifier ? parseIdentifier(input.identifier) : null;
  if (input.identifier && !identifier) throw new ReportRejected("invalidIdentifier");

  const addedTag = input.addedTag ? parseIdentifier(input.addedTag) : null;
  if (input.addedTag && addedTag?.type !== "tag") throw new ReportRejected("invalidIdentifier");

  const location = input.lat !== null && input.lng !== null ? { lat: input.lat, lng: input.lng } : null;
  if (location && !isInGeorgia(location)) throw new ReportRejected("locationOutside");

  return {
    identifier,
    addedTag: addedTag?.value ?? null,
    breed: input.breed,
    description: input.description,
    gender: input.gender,
    temperament: input.temperament,
    health: input.health,
    comments: input.comments,
    areaName: input.areaName,
    status: input.status,
    location,
  };
}

export async function POST(request: Request) {
  let storedPhoto: string | null = null;
  try {
    if (Number(request.headers.get("content-length") ?? 0) > MAX_PHOTO_BYTES + 100_000) {
      throw new ReportRejected("photoTooLarge");
    }
    const form = await request.formData().catch(() => {
      throw new ReportRejected("invalid");
    });
    const fields = Object.fromEntries(
      Object.keys(formSchema.shape).map((name) => [name, form.get(name) ?? ""]),
    );
    const input = formSchema.safeParse(fields);
    if (!input.success) throw new ReportRejected("invalid");
    if (input.data.homepage) throw new ReportRejected("spam");
    const report = readReport(input.data);

    if (!(await passesChallenge(input.data.altcha))) throw new ReportRejected("spam");
    if (!(await withinReportLimit(request))) throw new ReportRejected("tooMany");

    const entry = form.get("photo");
    const photo = entry instanceof File && entry.size > 0 ? entry : null;
    const existing = report.identifier ? await findDog(report.identifier) : null;
    assertComplete(report, Boolean(existing), Boolean(photo));

    if (photo) storedPhoto = await storePhoto(photo);
    const result = await saveDogReport(report, storedPhoto);
    return Response.json(result, { status: result.outcome === "created" ? 201 : 200 });
  } catch (error) {
    if (storedPhoto) await discardPhoto(storedPhoto);
    if (error instanceof ReportRejected) {
      return Response.json({ error: error.code }, { status: statusCodes[error.code] ?? 400 });
    }
    console.error("Could not save a dog report", error);
    return Response.json({ error: "server" }, { status: 500 });
  }
}
