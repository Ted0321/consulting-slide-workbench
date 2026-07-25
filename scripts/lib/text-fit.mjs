const DEFAULT_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

function glyphUnits(character) {
  if (/\s/u.test(character)) return 0.33;
  if (/[\u0000-\u007f]/u.test(character)) {
    if (/[A-Z]/u.test(character)) return 0.64;
    if (/[a-z0-9]/u.test(character)) return 0.56;
    return 0.48;
  }
  return 1;
}

function lineUnits(value) {
  return Array.from(String(value || "")).reduce((sum, character) => sum + glyphUnits(character), 0);
}

export function estimateTextFit({
  text,
  width,
  height,
  fontSize,
  lineHeight = 1.22,
  insets = DEFAULT_INSETS,
  safetyRatio = 0.94,
}) {
  const innerWidth = Math.max(1, Number(width) - Number(insets.left || 0) - Number(insets.right || 0));
  const innerHeight = Math.max(1, Number(height) - Number(insets.top || 0) - Number(insets.bottom || 0));
  const charactersPerLine = Math.max(1, innerWidth / Math.max(1, Number(fontSize)));
  const lines = String(text || "")
    .split(/\r?\n/gu)
    .reduce((sum, rawLine) => sum + Math.max(1, Math.ceil(lineUnits(rawLine) / charactersPerLine)), 0);
  const estimatedHeight = lines * Number(fontSize) * Number(lineHeight);
  const capacity = innerHeight * Number(safetyRatio);
  return {
    lines,
    estimatedHeight,
    innerWidth,
    innerHeight,
    utilization: estimatedHeight / innerHeight,
    fits: estimatedHeight <= capacity,
  };
}

export function fitTextToBox({
  text,
  width,
  height,
  minSize = 13,
  maxSize = 20,
  step = 0.5,
  lineHeight = 1.22,
  insets = DEFAULT_INSETS,
  safetyRatio = 0.94,
}) {
  const safeMin = Math.max(1, Number(minSize));
  const safeMax = Math.max(safeMin, Number(maxSize));
  const safeStep = Math.max(0.25, Number(step));
  for (let size = safeMax; size >= safeMin; size -= safeStep) {
    const roundedSize = Math.round(size * 4) / 4;
    const measurement = estimateTextFit({
      text,
      width,
      height,
      fontSize: roundedSize,
      lineHeight,
      insets,
      safetyRatio,
    });
    if (measurement.fits) return { fontSize: roundedSize, ...measurement };
  }
  const measurement = estimateTextFit({
    text,
    width,
    height,
    fontSize: safeMin,
    lineHeight,
    insets,
    safetyRatio,
  });
  return { fontSize: safeMin, ...measurement };
}

export function fitTextFontSize(options) {
  return fitTextToBox(options).fontSize;
}
