import { z } from "zod";
import { PlaceSearchBusyError, searchPlaces } from "@/server/places";

const inputSchema = z.object({
  q: z.string().trim().min(2).max(100),
  locale: z.enum(["ka", "en"]),
});

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const input = inputSchema.safeParse({ q: params.get("q"), locale: params.get("locale") });
  if (!input.success) return Response.json({ error: "invalid" }, { status: 400 });

  try {
    return Response.json(await searchPlaces(input.data.q, input.data.locale));
  } catch (error) {
    if (error instanceof PlaceSearchBusyError) {
      return Response.json({ error: "busy" }, { status: 429 });
    }
    console.error("Place search failed", error);
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}
