import assert from "node:assert/strict";
import { test } from "node:test";

import { guestRedirect } from "./guest-access.ts";

test("logged-out help redirects to login", () => {
  assert.equal(guestRedirect("/help"), "/login");
  assert.equal(guestRedirect("/help/"), "/login");
});

test("landing, login, register, and password reset stay open without a session", () => {
  assert.equal(guestRedirect("/"), null);
  assert.equal(guestRedirect("/login"), null);
  assert.equal(guestRedirect("/register"), null);
  assert.equal(guestRedirect("/forgot-password"), null);
  assert.equal(guestRedirect("/reset-password"), null);
});

test("signed-in app routes redirect when logged out", () => {
  assert.equal(guestRedirect("/journal"), "/login");
  assert.equal(guestRedirect("/settings"), "/login");
  assert.equal(guestRedirect("/account"), "/login");
  assert.equal(guestRedirect("/assets/btc"), "/login");
  assert.equal(guestRedirect("/docs"), "/login");
  assert.equal(guestRedirect("/admin"), "/login");
});
