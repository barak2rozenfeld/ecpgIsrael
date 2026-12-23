import { createAdminClient } from "@/lib/supabase/admin";

export type InviteDelivery = {
  emailed: boolean;
  signupUrl: string;
  loginUrl: string;
};

export async function deliverOrgInvite(options: {
  email: string;
  origin: string;
  orgName: string;
  existingAccount: boolean;
}): Promise<InviteDelivery> {
  const signupUrl = `${options.origin}/signup`;
  const loginUrl = `${options.origin}/login`;
  const redirectTo = options.existingAccount ? loginUrl : signupUrl;

  if (options.existingAccount) {
    return { emailed: false, signupUrl, loginUrl };
  }

  try {
    const admin = createAdminClient();
    const { error } = await admin.auth.admin.inviteUserByEmail(options.email, {
      redirectTo,
      data: { org_invite: true, org_name: options.orgName },
    });
    if (!error) {
      return { emailed: true, signupUrl, loginUrl };
    }
  } catch (error) {
    console.error("Org invite email failed:", error);
  }

  return { emailed: false, signupUrl, loginUrl };
}

export function inviteMailto(email: string, orgName: string, url: string) {
  const subject = encodeURIComponent(`הזמנה לדוח הדרכה, ${orgName}`);
  const body = encodeURIComponent(
    `נפתחה הזמנה לארגון ${orgName} באתר דוח הדרכה.\nאפשר להירשם או להתחבר עם האימייל שהוזמן:\n${url}`
  );
  return `mailto:${email}?subject=${subject}&body=${body}`;
}
