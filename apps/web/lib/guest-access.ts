const OPEN_WITHOUT_SESSION = new Set([
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
]);

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

/** Where a signed-out visitor is sent. Null means the route stays open. */
export function guestRedirect(pathname: string): "/login" | null {
  if (OPEN_WITHOUT_SESSION.has(normalizePath(pathname))) {
    return null;
  }
  return "/login";
}
