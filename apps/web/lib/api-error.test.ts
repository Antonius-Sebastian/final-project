import assert from "node:assert/strict";
import { test } from "node:test";

import { messageFromBody, readApiError } from "./api-error.ts";

test("a string detail is the message the user sees", () => {
  assert.equal(
    messageFromBody({ detail: "No USD price for BTC." }, "fallback"),
    "No USD price for BTC.",
  );
});

test("validation issues name the field and the problem", () => {
  assert.equal(
    messageFromBody(
      {
        detail: [
          { loc: ["body", "symbol"], msg: "String should have at least 1 character" },
          { loc: ["body", "email"], msg: "Field required" },
        ],
      },
      "fallback",
    ),
    "symbol: String should have at least 1 character email: Field required",
  );
});

test("a missing or unreadable body uses the fallback", async () => {
  assert.equal(messageFromBody({}, "Could not load the watchlist."), "Could not load the watchlist.");
  assert.equal(messageFromBody({ detail: [{ loc: ["body"] }] }, "Try again."), "Try again.");
  const response = {
    json: async () => {
      throw new Error("not json");
    },
  } as unknown as Response;
  assert.equal(await readApiError(response, "Try again."), "Try again.");
});
