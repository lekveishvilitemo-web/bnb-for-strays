import { z } from "zod";
import { categories } from "@/lib/map";
import { getMapItems } from "@/server/map-items";

export async function GET(request: Request) {
  const category = z.enum(categories).safeParse(new URL(request.url).searchParams.get("category"));
  if (!category.success) return Response.json({ error: "invalid" }, { status: 400 });

  try {
    return Response.json(await getMapItems(category.data), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not load map items", error);
    return Response.json({ error: "unavailable" }, { status: 500 });
  }
}
