import { z } from "zod";
import { markAdopted } from "@/server/establishments";
import { FormRejected } from "@/server/form-rejected";
import { handleForm } from "@/server/forms";

export async function POST(request: Request, { params }: RouteContext<"/api/adoptable-dogs/[id]/adopted">) {
  const { id } = await params;
  return handleForm(
    request,
    z.object({}),
    () => {
      if (!/^\d{1,9}$/.test(id)) throw new FormRejected("missing");
      return Number(id);
    },
    async (dogId) => {
      await markAdopted(dogId);
      return Response.json({ id: dogId });
    },
  );
}
