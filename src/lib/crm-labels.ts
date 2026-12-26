export type CrmKind = "admin" | "tester" | "real" | "internal";

export function crmKindLabel(kind: CrmKind) {
  switch (kind) {
    case "admin":
      return "מנהל האתר";
    case "tester":
      return "חשבון בדיקה";
    case "internal":
      return "פנימי";
    default:
      return "משתמש אמיתי";
  }
}
