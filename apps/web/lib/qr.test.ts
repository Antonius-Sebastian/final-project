import assert from "node:assert/strict";
import { test } from "node:test";

import { qrMatrix } from "./qr.ts";

function finder(matrix: boolean[][], ox: number, oy: number) {
  assert.equal(matrix[oy + 3][ox + 3], true);
  assert.equal(matrix[oy][ox], true);
  assert.equal(matrix[oy][ox + 6], true);
  assert.equal(matrix[oy + 6][ox], true);
}

test("a short code is square and keeps the three finders", () => {
  const matrix = qrMatrix("HELLO");
  assert.equal(matrix.length, matrix[0]?.length);
  assert.ok(matrix.length >= 21);
  finder(matrix, 0, 0);
  finder(matrix, matrix.length - 7, 0);
  finder(matrix, 0, matrix.length - 7);
});

test("an authenticator URI fits in one symbol", () => {
  const secret = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
  const uri = `otpauth://totp/Analysis%20Room:ada@example.com?secret=${secret}&issuer=Analysis%20Room&digits=6&period=30`;
  const matrix = qrMatrix(uri);
  assert.equal(matrix.length, matrix[0]?.length);
  assert.ok(matrix.length >= 45);
});
