import { z } from "zod";
import { handleMemberForm, readId } from "@/server/member-forms";
import { addOrganizationPhoto, removeOrganizationPhoto } from "@/server/organizations";

/** Adds the attached photo, or removes the one named in `remove`. */
export async function POST(request: Request, { params }: RouteContext<"/api/organizations/[id]/photos">) {
  const { id } = await params;
  return handleMemberForm(
    request,
    "organization",
    z.object({ remove: z.string().max(500) }),
    ({ remove }) => remove,
    (remove, member, photo) =>
      remove
        ? removeOrganizationPhoto(readId(id), member, remove)
        : addOrganizationPhoto(readId(id), member, photo.store),
  );
}
