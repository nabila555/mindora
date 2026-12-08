import { randomUUID } from "node:crypto";

/**
 * Test-only helpers that talk to a LOCAL Supabase stack (`npx supabase start`).
 *
 * The service-role key is read from E2E_SUPABASE_SERVICE_ROLE_KEY, which only ever
 * holds the well-known key of the local stack. The helpers refuse any non-local URL
 * so they can never create or delete users in a hosted project.
 */

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export type E2EConfig = {
  supabaseUrl: string;
  serviceRoleKey: string;
  mailpitUrl: string;
};

export function e2eConfig(): E2EConfig {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.E2E_SUPABASE_SERVICE_ROLE_KEY;
  const mailpitUrl = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:54324";

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "E2E tests need a local Supabase stack. Run `npx supabase start`, then set " +
        "NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and " +
        "E2E_SUPABASE_SERVICE_ROLE_KEY from `npx supabase status -o env` (see docs/TESTING.md).",
    );
  }
  for (const url of [supabaseUrl, mailpitUrl]) {
    if (!LOCAL_HOSTS.has(new URL(url).hostname)) {
      throw new Error(`Refusing to run E2E helpers against non-local URL ${url}.`);
    }
  }
  return { supabaseUrl, serviceRoleKey, mailpitUrl };
}

export type TestUser = { id: string; email: string; password: string; displayName: string };

/** A unique address, so parallel projects and reruns never collide. */
export function uniqueEmail(label: string): string {
  return `e2e-${label}-${randomUUID().slice(0, 8)}@example.test`;
}

export const TEST_PASSWORD = "e2e-password-1";

async function admin(path: string, init: RequestInit = {}): Promise<Response> {
  const { supabaseUrl, serviceRoleKey } = e2eConfig();
  const response = await fetch(`${supabaseUrl}/auth/v1/admin${path}`, {
    ...init,
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!response.ok) {
    throw new Error(`Supabase admin ${path} failed: ${response.status} ${await response.text()}`);
  }
  return response;
}

/** Creates a user whose email is already confirmed (the profile trigger runs as usual). */
export async function createConfirmedUser(label: string, displayName = "Test User") {
  const email = uniqueEmail(label);
  const response = await admin("/users", {
    method: "POST",
    body: JSON.stringify({
      email,
      password: TEST_PASSWORD,
      email_confirm: true,
      user_metadata: { display_name: displayName, timezone: "UTC" },
    }),
  });
  const { id } = (await response.json()) as { id: string };
  return { id, email, password: TEST_PASSWORD, displayName } satisfies TestUser;
}

type MailpitSummary = { ID: string };
type MailpitMessage = { HTML: string; Text: string };

/** Waits until at least `count` emails to `to` with a matching subject have arrived. */
export async function waitForEmailCount(to: string, subject: RegExp, count: number) {
  const { mailpitUrl } = e2eConfig();
  const deadline = Date.now() + 20_000;
  let seen = 0;

  while (Date.now() < deadline) {
    const query = encodeURIComponent(`to:"${to}"`);
    const list = await fetch(`${mailpitUrl}/api/v1/search?query=${query}`);
    if (list.ok) {
      const { messages } = (await list.json()) as { messages: { Subject: string }[] };
      seen = messages.filter((message) => subject.test(message.Subject)).length;
      if (seen >= count) return;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Expected ${count} emails matching ${subject} for ${to}, got ${seen}.`);
}

/**
 * Waits for the newest email to `to` whose subject matches, and returns the
 * /auth/confirm link inside it.
 */
export async function waitForAuthLink(to: string, subject: RegExp): Promise<string> {
  const { mailpitUrl } = e2eConfig();
  const deadline = Date.now() + 20_000;

  while (Date.now() < deadline) {
    const query = encodeURIComponent(`to:"${to}"`);
    const list = await fetch(`${mailpitUrl}/api/v1/search?query=${query}`);
    if (list.ok) {
      const { messages } = (await list.json()) as {
        messages: (MailpitSummary & { Subject: string })[];
      };
      const match = messages.find((message) => subject.test(message.Subject));
      if (match) {
        const detail = await fetch(`${mailpitUrl}/api/v1/message/${match.ID}`);
        const { HTML, Text } = (await detail.json()) as MailpitMessage;
        const href = /https?:\/\/[^\s"'<>]+\/auth\/confirm\?[^\s"'<>]+/.exec(HTML || Text)?.[0];
        if (!href) throw new Error(`No confirmation link in email "${match.Subject}".`);
        return href.replaceAll("&amp;", "&");
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No email matching ${subject} arrived for ${to}.`);
}
