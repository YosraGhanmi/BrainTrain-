-- Sign-in lockout: after 5 failed sign-ins the account is blocked for 15
-- minutes (see lib/auth/rate-limit.ts).
ALTER TABLE "auth_attempts" ADD COLUMN "lockedUntil" TIMESTAMP(3);
