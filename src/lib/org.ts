import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/user";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export type OrgRole = "admin" | "guide";

export type OrgMembership = {
  orgId: string;
  orgName: string;
  role: OrgRole;
  seatLimit: number;
};

export type OrgMember = {
  id: string;
  email: string;
  fullName: string;
  role: OrgRole;
  reportCount: number;
};

export type OrgInvite = {
  id: string;
  email: string;
  role: OrgRole;
  createdAt: string;
};

export type OrgReportSummary = {
  id: string;
  userId: string;
  instructorName: string;
  kindergartenName: string;
  reportDate: string;
  createdAt: string;
};

async function profileForUser(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("id, org_id, role, full_name")
    .eq("id", userId)
    .maybeSingle();
  return data as
    | { id: string; org_id: string | null; role: OrgRole; full_name: string | null }
    | null;
}

export async function pendingInviteForEmail(email: string) {
  if (!isAdminConfigured()) return null;
  const admin = createAdminClient();
  const { data } = await admin
    .from("org_invites")
    .select("id, org_id, email, role")
    .ilike("email", normalizeEmail(email))
    .is("accepted_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data as
    | { id: string; org_id: string; email: string; role: OrgRole }
    | null;
}

export async function emailHasPendingOrgInvite(email: string) {
  if (!isAdminConfigured()) return false;
  const invite = await pendingInviteForEmail(email);
  if (!invite) return false;
  return orgIsActive(invite.org_id);
}

export async function emailHasOrgAccess(email: string) {
  if (!isAdminConfigured()) return false;
  const normalized = normalizeEmail(email);
  if (!normalized) return false;

  const userId = await findUserIdByEmail(normalized);
  if (!userId) return false;
  const profile = await profileForUser(userId);
  if (!profile?.org_id) return false;
  return orgIsActive(profile.org_id);
}

async function orgIsActive(orgId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("orgs")
    .select("active")
    .eq("id", orgId)
    .maybeSingle();
  return data?.active !== false;
}

export async function findUserIdByEmail(email: string) {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("find_user_id_by_email", {
    p_email: normalizeEmail(email),
  });
  if (error) throw error;
  return (data as string | null) ?? null;
}

export async function acceptPendingInvite(userId: string, email: string) {
  if (!isAdminConfigured()) return null;
  const invite = await pendingInviteForEmail(email);
  if (!invite) return null;

  const admin = createAdminClient();
  const profile = await profileForUser(userId);
  if (profile?.org_id && profile.org_id !== invite.org_id) {
    throw new Error("החשבון כבר משויך לארגון אחר");
  }
  if (!(await orgIsActive(invite.org_id))) {
    throw new Error("הארגון הזה אינו פעיל כרגע");
  }

  const { data: org } = await admin
    .from("orgs")
    .select("seat_limit")
    .eq("id", invite.org_id)
    .maybeSingle();
  const { count: memberCount } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("org_id", invite.org_id);
  if (
    profile?.org_id !== invite.org_id &&
    (memberCount ?? 0) >= Number(org?.seat_limit ?? 5)
  ) {
    throw new Error("מספר המקומות בארגון מלא");
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({ org_id: invite.org_id, role: invite.role, tier: "org" })
    .eq("id", userId);
  if (profileError) throw profileError;

  const { error: inviteError } = await admin
    .from("org_invites")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invite.id);
  if (inviteError) throw inviteError;

  return invite.org_id;
}

export async function getOrgMembership(): Promise<OrgMembership | null> {
  const user = await getUser();
  if (!user?.email || !isAdminConfigured()) return null;

  const profile = await profileForUser(user.id);
  if (!profile?.org_id) return null;

  const admin = createAdminClient();
  const { data: org } = await admin
    .from("orgs")
    .select("id, name, seat_limit, active")
    .eq("id", profile.org_id)
    .maybeSingle();
  if (!org || org.active === false) return null;

  return {
    orgId: org.id as string,
    orgName: (org.name as string) || "ארגון",
    role: profile.role === "admin" ? "admin" : "guide",
    seatLimit: Number(org.seat_limit ?? 5),
  };
}

export async function getOrgDashboard() {
  const user = await getUser();
  const membership = await getOrgMembership();
  if (!user || !membership) return null;

  const admin = createAdminClient();
  const { data: profiles } = await admin
    .from("profiles")
    .select("id, full_name, role")
    .eq("org_id", membership.orgId);

  const { data: emailRows } = await admin.rpc("org_member_emails", {
    p_org_id: membership.orgId,
  });
  const emailById = new Map(
    ((emailRows ?? []) as { id: string; email: string }[]).map((row) => [
      row.id,
      row.email ?? "",
    ])
  );
  const isAdmin = membership.role === "admin";

  const { data: reports } = await admin
    .from("reports")
    .select("id, user_id, instructor_name, kindergarten_name, report_date, created_at")
    .eq("org_id", membership.orgId)
    .order("created_at", { ascending: false });

  const reportCountByUser = new Map<string, number>();
  for (const report of reports ?? []) {
    const userId = report.user_id as string;
    reportCountByUser.set(userId, (reportCountByUser.get(userId) ?? 0) + 1);
  }
  const visibleReports =
    membership.role === "admin"
      ? reports ?? []
      : (reports ?? []).filter((report) => report.user_id === user.id);

  const { data: invites } = await admin
    .from("org_invites")
    .select("id, email, role, created_at")
    .eq("org_id", membership.orgId)
    .is("accepted_at", null)
    .order("created_at", { ascending: false });

  return {
    membership,
    members: (profiles ?? []).map((profile) => {
      const id = profile.id as string;
      const own = id === user.id;
      return {
        id,
        email: isAdmin || own ? emailById.get(id) ?? "" : "",
        fullName: (profile.full_name as string | null) ?? "",
        role: (profile.role === "admin" ? "admin" : "guide") as OrgRole,
        reportCount: isAdmin || own ? reportCountByUser.get(id) ?? 0 : 0,
      };
    }) satisfies OrgMember[],
    invites: isAdmin
      ? (invites ?? []).map((invite) => ({
          id: invite.id as string,
          email: invite.email as string,
          role: (invite.role === "admin" ? "admin" : "guide") as OrgRole,
          createdAt: invite.created_at as string,
        }))
      : [],
    reports: visibleReports.map((report) => ({
      id: report.id as string,
      userId: report.user_id as string,
      instructorName: (report.instructor_name as string) ?? "",
      kindergartenName: (report.kindergarten_name as string) ?? "",
      reportDate: (report.report_date as string) ?? "",
      createdAt: report.created_at as string,
    })) satisfies OrgReportSummary[],
  };
}

export async function orgAccountDeleteState(userId: string) {
  if (!isAdminConfigured()) return { kind: "none" as const };
  const profile = await profileForUser(userId);
  if (!profile?.org_id) return { kind: "none" as const };

  const admin = createAdminClient();
  const { data: members } = await admin
    .from("profiles")
    .select("id, role")
    .eq("org_id", profile.org_id);
  const others = (members ?? []).filter((member) => member.id !== userId);
  const otherAdmins = others.filter((member) => member.role === "admin");

  if (profile.role === "admin" && others.length > 0 && otherAdmins.length === 0) {
    return { kind: "blocked" as const, orgId: profile.org_id };
  }
  if (others.length === 0) {
    return { kind: "last-member" as const, orgId: profile.org_id };
  }
  return { kind: "ok" as const, orgId: profile.org_id };
}

export async function closeEmptyOrg(orgId: string) {
  const admin = createAdminClient();
  await admin
    .from("org_invites")
    .delete()
    .eq("org_id", orgId)
    .is("accepted_at", null);
  await admin.from("orgs").update({ active: false }).eq("id", orgId);
}

export async function countOrgSeats(orgId: string) {
  const admin = createAdminClient();
  const { count: memberCount } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId);
  const { count: inviteCount } = await admin
    .from("org_invites")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId)
    .is("accepted_at", null);
  return (memberCount ?? 0) + (inviteCount ?? 0);
}
