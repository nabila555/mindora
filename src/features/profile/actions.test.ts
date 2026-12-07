import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  revalidatePath: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/features/auth/session", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    from: (table: string) => {
      expect(table).toBe("profiles");
      return { update: mocks.update };
    },
  }),
}));

import { updateProfileAction } from "./actions";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const USER = { id: "11111111-1111-4111-8111-111111111111", email: "ada@example.com" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.update.mockReturnValue({ eq: mocks.eq });
  mocks.eq.mockReturnValue({ select: mocks.select });
});

describe("updateProfileAction", () => {
  it("refuses when signed out", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    const result = await updateProfileAction(null, form({ displayName: "Ada", timezone: "UTC" }));
    expect(result.ok === false && result.error.code).toBe("UNAUTHENTICATED");
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("updates only the signed-in user's row and refreshes the shell", async () => {
    mocks.getCurrentUser.mockResolvedValue(USER);
    mocks.select.mockResolvedValue({ data: [{ id: USER.id }], error: null });

    const result = await updateProfileAction(
      null,
      form({ displayName: " Ada L ", timezone: "Europe/London", user_id: "someone-else" }),
    );

    expect(result).toEqual({ ok: true, data: undefined });
    expect(mocks.update).toHaveBeenCalledWith({
      display_name: "Ada L",
      timezone: "Europe/London",
    });
    expect(mocks.eq).toHaveBeenCalledWith("id", USER.id);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("validates the name and time zone", async () => {
    mocks.getCurrentUser.mockResolvedValue(USER);
    const result = await updateProfileAction(
      null,
      form({ displayName: "", timezone: "Mars/Olympus" }),
    );
    expect(result.ok === false && Object.keys(result.error.fieldErrors ?? {})).toEqual([
      "displayName",
      "timezone",
    ]);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("maps a database time zone rejection to the field", async () => {
    mocks.getCurrentUser.mockResolvedValue(USER);
    mocks.select.mockResolvedValue({ data: null, error: { code: "23514", message: "check" } });
    const result = await updateProfileAction(null, form({ displayName: "Ada", timezone: "UTC" }));
    expect(result.ok === false && result.error.fieldErrors?.timezone).toBeTruthy();
  });

  it("reports a missing profile and other failures", async () => {
    mocks.getCurrentUser.mockResolvedValue(USER);
    mocks.select.mockResolvedValueOnce({ data: [], error: null });
    const missing = await updateProfileAction(null, form({ displayName: "Ada", timezone: "UTC" }));
    expect(missing.ok === false && missing.error.code).toBe("NOT_FOUND");

    mocks.select.mockResolvedValueOnce({ data: null, error: { code: "XX000", message: "boom" } });
    const failed = await updateProfileAction(null, form({ displayName: "Ada", timezone: "UTC" }));
    expect(failed.ok === false && failed.error).toEqual({
      code: "INTERNAL",
      message: "Your changes couldn't be saved. Please try again.",
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
