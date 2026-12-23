import { z } from "zod";
import { genders, parseIdentifier, statuses } from "@/lib/dogs";
import { assertComplete, findDog, saveDogReport, type DogReport } from "@/server/dogs";
import { FormRejected } from "@/server/form-rejected";
import { coordinate, handleForm, optional, readLocation, text } from "@/server/forms";

const schema = z.object({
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
  lat: coordinate,
  lng: coordinate,
});

function readReport({ identifier: typedId, addedTag: typedTag, lat, lng, ...answers }: z.infer<typeof schema>): DogReport {
  const identifier = typedId ? parseIdentifier(typedId) : null;
  if (typedId && !identifier) throw new FormRejected("invalidIdentifier");
  const addedTag = typedTag ? parseIdentifier(typedTag) : null;
  if (typedTag && addedTag?.type !== "tag") throw new FormRejected("invalidIdentifier");
  return { ...answers, identifier, addedTag: addedTag?.value ?? null, location: readLocation({ lat, lng }) };
}

export const POST = (request: Request) =>
  handleForm(request, schema, readReport, async (report, photo) => {
    const existing = report.identifier ? await findDog(report.identifier) : null;
    assertComplete(report, Boolean(existing), photo.given);
    const result = await saveDogReport(report, await photo.store());
    return Response.json(result, { status: result.outcome === "created" ? 201 : 200 });
  });
