import test from "node:test";
import assert from "node:assert/strict";
import { fitTextToBox } from "./lib/text-fit.mjs";

test("uses the maximum size when short text has sufficient room", () => {
  const result = fitTextToBox({
    text: "専門性とサービス提供体制を強化",
    width: 560,
    height: 58,
    minSize: 18,
    maxSize: 24,
  });
  assert.equal(result.fontSize, 24);
  assert.equal(result.fits, true);
});

test("reduces font size as structured bullet content grows", () => {
  const short = fitTextToBox({
    text: "• 入門研修を実施\n• 職場体験を提供",
    width: 540,
    height: 126,
    minSize: 13,
    maxSize: 22,
  });
  const long = fitTextToBox({
    text: [
      "• 入門的研修で介護理解を促進し、未経験者の不安を下げる",
      "• 職場体験を通じて就労前の懸念を解消する",
      "• マッチングで事業者との接点を形成する",
      "• 研修受講から入職までを一体的に支援する",
    ].join("\n"),
    width: 540,
    height: 126,
    minSize: 13,
    maxSize: 22,
  });
  assert.ok(short.fontSize > long.fontSize);
  assert.equal(long.fits, true);
});

test("never shrinks below the configured minimum", () => {
  const result = fitTextToBox({
    text: "非常に長い説明文".repeat(80),
    width: 300,
    height: 60,
    minSize: 13,
    maxSize: 20,
  });
  assert.equal(result.fontSize, 13);
  assert.equal(result.fits, false);
});
