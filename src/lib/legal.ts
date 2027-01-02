export const TERMS_VERSION = "2027-01-02-4";
export const PRIVACY_VERSION = "2027-01-02-3";

/**
 * Versions that a buyer could approve before paying. When a version changes,
 * the new one is added here and the earlier ones stay, because a page that was
 * open during the update still sends the earlier version.
 */
export const CHECKOUT_TERMS_VERSIONS = ["2026-12-26-4", "2026-12-27-1", "2026-12-27-2", "2026-12-29-1", "2027-01-02-1", "2027-01-02-2", "2027-01-02-3", "2027-01-02-4"];
export const CHECKOUT_PRIVACY_VERSIONS = [
  "2026-12-26-5",
  "2026-12-27-1",
  "2026-12-27-2",
  "2026-12-29-1",
  "2026-12-29-2",
  "2026-12-29-3",
  "2027-01-02-1",
  "2027-01-02-2",
  "2027-01-02-3",
];
