import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/user";
import { mintPortalUrlForSignedInUser } from "@/lib/paddle-portal";

async function openPortal(request: Request) {
  const user = await getUser();
  if (!user) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", "/account");
    return NextResponse.redirect(login);
  }

  try {
    const result = await mintPortalUrlForSignedInUser();
    if ("error" in result) {
      if (result.error === "unauthenticated") {
        const login = new URL("/login", request.url);
        login.searchParams.set("next", "/account");
        return NextResponse.redirect(login);
      }
      const account = new URL("/account", request.url);
      account.searchParams.set("portal", "missing");
      return NextResponse.redirect(account);
    }

    return NextResponse.redirect(result.url);
  } catch (error) {
    console.error("Portal session failed:", error);
    const account = new URL("/account", request.url);
    account.searchParams.set("portal", "error");
    return NextResponse.redirect(account);
  }
}

export async function GET(request: Request) {
  return openPortal(request);
}

export async function POST(request: Request) {
  return openPortal(request);
}
