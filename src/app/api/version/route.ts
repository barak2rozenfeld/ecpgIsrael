import { NextResponse } from "next/server";
import { API_NO_STORE } from "@/lib/cache-headers";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      version: site.version,
      deploymentId: process.env.VERCEL_DEPLOYMENT_ID ?? null,
    },
    {
      headers: {
        "Cache-Control": API_NO_STORE,
        "CDN-Cache-Control": "no-store",
      },
    }
  );
}
