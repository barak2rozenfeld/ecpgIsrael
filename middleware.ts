import { NextResponse, type NextRequest } from "next/server";
import {
  API_NO_STORE,
  HTML_PRIVATE,
  HTML_REVALIDATE,
  hasAuthCookie,
  isPrivatePath,
} from "@/lib/cache-headers";

function applyCacheHeaders(request: NextRequest, response: NextResponse) {
  const { pathname } = request.nextUrl;
  const cookieNames = request.cookies.getAll().map((cookie) => cookie.name);
  const privateResponse =
    isPrivatePath(pathname) || hasAuthCookie(cookieNames);

  if (pathname.startsWith("/api/")) {
    response.headers.set("Cache-Control", API_NO_STORE);
    response.headers.set("CDN-Cache-Control", "no-store");
    return response;
  }

  const accept = request.headers.get("accept") ?? "";
  const fetchDest = request.headers.get("sec-fetch-dest");
  const isDocument =
    fetchDest === "document" ||
    (!fetchDest && accept.includes("text/html"));

  if (!isDocument) return response;

  if (privateResponse) {
    response.headers.set("Cache-Control", HTML_PRIVATE);
    response.headers.set("CDN-Cache-Control", "no-store");
  } else {
    response.headers.set("Cache-Control", HTML_REVALIDATE);
    response.headers.set(
      "CDN-Cache-Control",
      "public, max-age=0, must-revalidate"
    );
  }

  return response;
}

export async function middleware(request: NextRequest) {
  // Until Supabase keys are set, keep the site running and still apply cache headers.
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return applyCacheHeaders(request, NextResponse.next());
  }

  const { updateSession } = await import("@/lib/supabase/middleware");
  const response = await updateSession(request);
  return applyCacheHeaders(request, response);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static files and images.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
