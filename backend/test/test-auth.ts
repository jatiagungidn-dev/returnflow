import type { RequestHandler } from "express";

export const TEST_USER_ID = "00000000-0000-4000-8000-000000000001";

export function createTestAuth(
  role: "STAFF" | "ADMIN" = "STAFF",
): RequestHandler {
  return (req, _res, next) => {
    req.user = {
      id: TEST_USER_ID,
      name: "Test User",
      email: "test@example.com",
      role,
    };

    next();
  };
}

export const testAuth = createTestAuth("ADMIN");
