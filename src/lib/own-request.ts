/** A request made by this site's own pages. Another site cannot send JSON here. */
export function isOwnJsonRequest(request: Request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return false;
  const from = request.headers.get("sec-fetch-site");
  return !from || from === "same-origin";
}
