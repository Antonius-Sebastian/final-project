/**
 * Turn an API error body into one sentence a person can read.
 * FastAPI may send `detail` as a string or as a list of validation issues.
 * Anything else falls back, so the UI never receives an object.
 */

export function messageFromBody(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") {
    return fallback;
  }
  const text = detailToText((body as { detail?: unknown }).detail);
  return text || fallback;
}

export async function readApiError(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    return messageFromBody(await response.json(), fallback);
  } catch {
    return fallback;
  }
}

function detailToText(detail: unknown): string {
  if (typeof detail === "string") {
    return detail.trim();
  }
  if (Array.isArray(detail)) {
    return detail
      .map(issueToText)
      .filter((part) => part.length > 0)
      .join(" ");
  }
  return issueToText(detail);
}

function issueToText(issue: unknown): string {
  if (typeof issue === "string") {
    return issue.trim();
  }
  if (!issue || typeof issue !== "object") {
    return "";
  }
  const record = issue as { msg?: unknown; loc?: unknown };
  const msg = typeof record.msg === "string" ? record.msg.trim() : "";
  const loc = Array.isArray(record.loc)
    ? record.loc
        .filter((part): part is string => typeof part === "string" && part !== "body")
        .join(" ")
    : "";
  if (msg && loc) {
    return `${loc}: ${msg}`;
  }
  return msg;
}
