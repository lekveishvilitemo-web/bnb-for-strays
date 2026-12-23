import { readLocalPhoto } from "@/server/photos";

export async function GET(_request: Request, { params }: RouteContext<"/api/uploads/[name]">) {
  const photo = await readLocalPhoto((await params).name);
  if (!photo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(photo), { headers: { "Content-Type": "image/webp" } });
}
