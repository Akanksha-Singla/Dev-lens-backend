import { describe, expect, it, vi } from "vitest";
import { requireAuth } from "./requireAuth";
import { signSession, SESSION_COOKIE } from "../utils/session";

describe("requireAuth middleware", () => {
  it("returns 401 when session cookie is missing", () => {
    const req = { cookies: {} } as any;
    const json = vi.fn();
    const status = vi.fn().mockReturnValue({ json });
    const res = { status } as any;
    const next = vi.fn();

    requireAuth(req, res, next);

    expect(status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("attaches user when session cookie is valid", () => {
    process.env.SESSION_SECRET = "test-session-secret-value-32chars!";
    const token = signSession({ userId: 42 });
    const req = { cookies: { [SESSION_COOKIE]: token } } as any;
    const json = vi.fn();
    const status = vi.fn().mockReturnValue({ json });
    const res = { status } as any;
    const next = vi.fn();

    requireAuth(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.user).toEqual({ id: 42 });
  });
});