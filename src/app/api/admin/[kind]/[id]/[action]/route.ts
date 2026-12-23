import { z } from "zod";
import { genders, parseIdentifier, statuses } from "@/lib/dogs";
import {
  deleteAdoptableDog,
  deleteDog,
  deleteEstablishment,
  editAdoptableDog,
  editDog,
  editEstablishment,
  undoSubmission,
} from "@/server/admin";
import { resetPassword } from "@/server/auth";
import { FormRejected } from "@/server/form-rejected";
import { coordinate, readLocation, text } from "@/server/forms";
import { handleMemberForm, readId } from "@/server/member-forms";
import { decisions, deleteOrganization, findOwnerId, reviewOrganization } from "@/server/organizations";
import { adoptableDogSchema, placeSchema, readAdoptableDog, readPlace } from "@/server/place-forms";

const dogSchema = z.object({
  tagNumber: text(60),
  breed: text(80),
  description: text(600),
  temperament: text(200),
  health: text(600),
  comments: text(600),
  areaName: text(120),
  gender: z.enum(genders),
  status: z.enum(statuses),
  lat: coordinate,
  lng: coordinate,
});

const nothing = z.object({});

/** Everything an admin can do. Each entry checks the admin's session again before running. */
const actions: Record<string, (request: Request, id: string) => Promise<Response>> = {
  "dogs/edit": (request, id) =>
    handleMemberForm(
      request,
      "admin",
      dogSchema,
      ({ tagNumber, lat, lng, ...answers }) => {
        const tag = tagNumber ? parseIdentifier(tagNumber) : null;
        if (tagNumber && tag?.type !== "tag") throw new FormRejected("invalidIdentifier");
        const location = readLocation({ lat, lng });
        if (!location) throw new FormRejected("locationRequired");
        return { ...answers, tagNumber: tag?.value ?? null, location };
      },
      (edit, _admin, photo) => editDog(readId(id), edit, photo.store),
    ),
  "dogs/delete": (request, id) => handleMemberForm(request, "admin", nothing, () => readId(id), deleteDog),

  "places/edit": (request, id) =>
    handleMemberForm(
      request,
      "admin",
      placeSchema.extend({ removePhoto: z.string() }),
      ({ removePhoto, ...place }) => ({ place: readPlace(place), removePhoto: removePhoto === "yes" }),
      ({ place, removePhoto }, _admin, photo) => editEstablishment(readId(id), place, removePhoto, photo.store),
    ),
  "places/delete": (request, id) => handleMemberForm(request, "admin", nothing, () => readId(id), deleteEstablishment),

  "adoptable-dogs/edit": (request, id) =>
    handleMemberForm(
      request,
      "admin",
      adoptableDogSchema.extend({ status: z.enum(["available", "adopted"]) }),
      ({ status, ...dog }) => ({ status, dog: readAdoptableDog(dog) }),
      ({ status, dog }, _admin, photo) => editAdoptableDog(readId(id), dog, status, photo.store),
    ),
  "adoptable-dogs/delete": (request, id) =>
    handleMemberForm(request, "admin", nothing, () => readId(id), deleteAdoptableDog),

  "submissions/undo": (request, id) => handleMemberForm(request, "admin", nothing, () => readId(id), undoSubmission),

  "organizations/review": (request, id) =>
    handleMemberForm(
      request,
      "admin",
      z.object({ decision: z.enum(decisions), version: z.coerce.number().int(), note: text(500) }),
      (answers) => answers,
      ({ decision, version, note }) => reviewOrganization(readId(id), decision, version, note),
    ),
  "organizations/password": (request, id) =>
    handleMemberForm(request, "admin", nothing, () => readId(id), async (organizationId) => ({
      password: await resetPassword(await findOwnerId(organizationId)),
    })),
  "organizations/delete": (request, id) =>
    handleMemberForm(request, "admin", nothing, () => readId(id), deleteOrganization),
};

export async function POST(request: Request, { params }: RouteContext<"/api/admin/[kind]/[id]/[action]">) {
  const { kind, id, action } = await params;
  const name = `${kind}/${action}`;
  if (!Object.hasOwn(actions, name)) return Response.json({ error: "missing" }, { status: 404 });
  return actions[name](request, id);
}
