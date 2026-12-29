import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/user";
import { mintPortalUrlForSignedInUser } from "@/lib/paddle-portal";

/**
 * The button is a form that sends POST. The redirect is 303, so the browser
 * opens the next page with GET. Paddle's portal refuses a POST.
 */
function goTo(url: string | URL) {
  return NextResponse.redirect(url, { status: 303 });
}

async function openPortal(request: Request) {
  const login = new URL("/login", request.url);
  login.searchParams.set("next", "/home");

  const user = await getUser();
  if (!user) return goTo(login);

  try {
    const result = await mintPortalUrlForSignedInUser();
    if ("error" in result) {
      if (result.error === "unauthenticated") return goTo(login);
      const home = new URL("/home", request.url);
      home.searchParams.set("portal", "missing");
      return goTo(home);
    }

    return goTo(result.url);
  } catch (error) {
    console.error("Portal session failed:", error);
    const home = new URL("/home", request.url);
    home.searchParams.set("portal", "error");
    return goTo(home);
  }
}

export async function GET(request: Request) {
  return openPortal(request);
}

export async function POST(request: Request) {
  return openPortal(request);
}
