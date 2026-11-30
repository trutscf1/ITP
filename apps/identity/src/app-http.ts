// The HTTP helpers every route of `identity` shares: the error answer of SCF-F-21, the reading of
// a JSON object body, and the time limit of a health probe (SCF-F-5).
import type { ErrorCode } from "@stash/contracts";
import { errorReplies } from "@stash/contracts";
import type { Context } from "hono";

export const sessionCookie = "stash_session";

/** The largest JSON body a route reads; a larger one is refused as invalid (IDN-E-1). */
export const maxBodyBytes = 16 * 1024;

export function fail(
  context: Context,
  code: ErrorCode,
  headers: Record<string, string> = {},
) {
  const { status, body } = errorReplies[code];
  return context.json(body, status, headers);
}

/** The JSON object of a request body, or undefined when there is none or it is not an object. */
export async function readObject(
  context: Context,
): Promise<Record<string, unknown> | undefined> {
  try {
    const body: unknown = await context.req.json();
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

export async function within(
  check: () => Promise<void>,
  timeoutMs: number,
): Promise<"ok" | "down"> {
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      check(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
      }),
    ]);
    return "ok";
  } catch {
    return "down";
  } finally {
    if (timer) clearTimeout(timer);
  }
}
