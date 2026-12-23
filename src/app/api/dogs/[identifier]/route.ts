import { parseIdentifier } from "@/lib/dogs";
import { findDog } from "@/server/dogs";

export async function GET(_request: Request, { params }: RouteContext<"/api/dogs/[identifier]">) {
  const identifier = parseIdentifier((await params).identifier);
  if (!identifier) return Response.json({ error: "invalidIdentifier" }, { status: 400 });
  try {
    const dog = await findDog(identifier);
    if (!dog) return Response.json({ error: "notFound" }, { status: 404 });
    return Response.json(dog, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not look up a dog", error);
    return Response.json({ error: "server" }, { status: 500 });
  }
}
