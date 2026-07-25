import assert from "node:assert/strict";
import test from "node:test";
import { canonicalManifestBytes } from "./update-public-package-manifest.mjs";

test("public package text fingerprints ignore checkout line endings", () => {
  const lf = canonicalManifestBytes(Buffer.from("first\nsecond\n", "utf8"));
  const crlf = canonicalManifestBytes(Buffer.from("first\r\nsecond\r\n", "utf8"));
  const cr = canonicalManifestBytes(Buffer.from("first\rsecond\r", "utf8"));
  assert.deepEqual(crlf, lf);
  assert.deepEqual(cr, lf);
});

test("public package binary fingerprints preserve original bytes", () => {
  const binary = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x0d, 0x0a, 0xff]);
  assert.deepEqual(canonicalManifestBytes(binary), binary);
});
