import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { withinRateLimit } from "@/lib/rate-limit";
import { isSignupDemoEmail, signupDemoCode } from "@/lib/signup-demo";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * A 6 digit code that proves control of an inbox before an account is created
 * or opened. Only a keyed hash is stored. Server only.
 */
const CODE_MINUTES = 15;
/** After a correct code there is this long to finish the form. */
const VERIFIED_MINUTES = 45;
const MAX_ATTEMPTS = 5;

export const SIGNUP_CODE_PATTERN = /^\d{6}$/;

function hashCode(email: string, code: string) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  return createHmac("sha256", key).update(`signup-code:${email}:${code}`).digest("hex");
}

export async function createSignupCode(email: string) {
  const admin = createAdminClient();
  const code = isSignupDemoEmail(email)
    ? signupDemoCode()
    : String(randomInt(0, 1_000_000)).padStart(6, "0");
  await admin
    .from("signup_codes")
    .delete()
    .lt("created_at", new Date(Date.now() - 86_400_000).toISOString());
  const { error } = await admin.from("signup_codes").upsert({
    email,
    code_hash: hashCode(email, code),
    expires_at: new Date(Date.now() + CODE_MINUTES * 60_000).toISOString(),
    attempts: 0,
    verified_at: null,
    created_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  return code;
}

export type CodeCheck = "ok" | "wrong" | "expired" | "locked";

/**
 * A correct code marks the email as verified. The same code is sent again with
 * the account details, and stays good for a while after that first check.
 */
export async function checkSignupCode(email: string, code: string): Promise<CodeCheck> {
  const admin = createAdminClient();
  // The guess is counted before it is compared, in one database statement.
  const { data, error } = await admin.rpc("consume_signup_attempt", {
    p_email: email,
    p_max: MAX_ATTEMPTS,
  });
  if (error) throw new Error(error.message);
  const row = (data as { code_hash: string; expires_at: string; verified_at: string | null }[])[0];
  if (!row) {
    const { data: left } = await admin
      .from("signup_codes")
      .select("email")
      .eq("email", email)
      .maybeSingle();
    return left ? "locked" : "expired";
  }

  const limit = row.verified_at
    ? Date.parse(row.verified_at) + VERIFIED_MINUTES * 60_000
    : Date.parse(row.expires_at);
  if (limit <= Date.now()) return "expired";

  const given = Buffer.from(hashCode(email, code), "hex");
  const stored = Buffer.from(row.code_hash, "hex");
  if (given.length !== stored.length || !timingSafeEqual(given, stored)) return "wrong";

  // A correct code gives the guesses back, for the second step of the form.
  const { error: markError } = await admin
    .from("signup_codes")
    .update({ verified_at: new Date().toISOString(), attempts: 0 })
    .eq("email", email);
  if (markError) throw new Error(markError.message);
  return "ok";
}

/** Lets the database accept the account that the server is about to create. */
export async function allowAccountCreation(email: string) {
  const { error } = await createAdminClient()
    .from("signup_codes")
    .update({ create_until: new Date(Date.now() + 30_000).toISOString() })
    .eq("email", email);
  if (error) throw new Error(error.message);
}

/**
 * A daily limit on guesses for one address. A new code does not reset it.
 * A database failure closes the door rather than opening it.
 */
export function guessAllowed(email: string) {
  if (isSignupDemoEmail(email)) return Promise.resolve(true);
  return withinRateLimit({
    scope: "signup-guess-email",
    id: email,
    windowSeconds: 86_400,
    max: 25,
    failClosed: true,
  });
}

export async function deleteSignupCode(email: string) {
  await createAdminClient().from("signup_codes").delete().eq("email", email);
}

export function codeProblem(result: Exclude<CodeCheck, "ok">) {
  if (result === "wrong") return "הקוד לא נכון. אפשר לנסות שוב.";
  if (result === "locked") return "היו יותר מדי ניסיונות. אפשר לבקש קוד חדש.";
  return "הקוד כבר לא תקף. אפשר לבקש קוד חדש.";
}
