import { getEducation } from "@/lib/education";

export const dynamic = "force-static";

export function GET() {
  return Response.json(getEducation(), { headers: { "Access-Control-Allow-Origin": "*" } });
}
