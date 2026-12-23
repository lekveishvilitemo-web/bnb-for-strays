import { handleMemberForm, readId } from "@/server/member-forms";
import { organizationSchema, readOrganization, updateOrganization } from "@/server/organizations";

export async function POST(request: Request, { params }: RouteContext<"/api/organizations/[id]">) {
  const { id } = await params;
  return handleMemberForm(request, "organization", organizationSchema, readOrganization, (answers, member, photo) =>
    updateOrganization(readId(id), member, answers, photo.store),
  );
}
