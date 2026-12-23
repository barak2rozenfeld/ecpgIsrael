import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/user";
import { mintPortalUrlForSignedInUser } from "@/lib/paddle-portal";

async function openPortal(request: Request) {
  const user = await getUser();
  if (!user) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", "/home");
    return NextResponse.redirect(login);
  }

  try {
    const result = await mintPortalUrlForSignedInUser();
    if ("error" in result) {
      if (result.error === "unauthenticated") {
        const login = new URL("/login", request.url);
        login.searchParams.set("next", "/home");
        return NextResponse.redirect(login);
      }
      const home = new URL("/home", request.url);
      home.searchParams.set("portal", "missing");
      return NextResponse.redirect(home);
    }

    return NextResponse.redirect(result.url);
  } catch (error) {
    console.error("Portal session failed:", error);
    const home = new URL("/home", request.url);
    home.searchParams.set("portal", "error");
    return NextResponse.redirect(home);
  }
}

export async function GET(request: Request) {
  return openPortal(request);
}

export async function POST(request: Request) {
  return openPortal(request);
}
