import { FormRejected } from "@/server/form-rejected";
import { handleMemberForm } from "@/server/member-forms";
import { createOrganization, organizationSchema, readOrganization } from "@/server/organizations";

export const POST = (request: Request) =>
  handleMemberForm(request, "organization", organizationSchema, readOrganization, async (answers, member, photo) => {
    if (member.role === "admin") throw new FormRejected("forbidden");
    return createOrganization(member, answers, photo.store);
  });
