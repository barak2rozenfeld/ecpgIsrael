import { requireAppAccess } from "@/lib/require-app-access";

export default async function ReportLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAppAccess("/report");
  return children;
}
