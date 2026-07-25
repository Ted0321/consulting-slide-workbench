const BODY_TOP = 238;
const BODY_BOTTOM = 925;

const EXPLANATORY_NAME = /(?:objective|actions|output|rationale|body|detail|note|summary|comparison-cell|foundation|branch|driver|insight|decision-body|process-output|process-detail|governance-stage)/iu;
const AUXILIARY_NAME = /(?:frame|section|heading|title|label|value|axis|legend|year|unit|marker|footer|source|divider|line|corner|conclusion|lever-top)/iu;
const LIST_ROLE_NAME = /(?:actions|outputs|drivers|impacts|risks|items)/iu;
const TABLE_ROLE_NAME = /(?:comparison|matrix|table)/iu;
const TABLE_CELL_NAME = /(?:comparison-(?:cell|band|scorecard)|matrix-cell|table-cell)/iu;
const PRIMARY_TEXT_ROLE_NAME = /(?:objective|decision-title|lever-top|milestone-\d+-title|core-title|value)/iu;
const SECONDARY_TEXT_ROLE_NAME = /(?:section-heading|lane-\d+-label|metric-label)/iu;
const DETAIL_TEXT_ROLE_NAME = /(?:actions|facts|rationale|body|detail|note|output|interpretation|summary)/iu;

function normalizedText(value) {
  return String(value || "").replace(/\s+/gu, " ").trim();
}

function countBullets(value) {
  return String(value || "")
    .split(/\r?\n/gu)
    .filter((line) => /^\s*(?:[•▪■●・\-–—]|\d+[.)])/u.test(line))
    .length;
}

function lineCount(element) {
  return Math.max(
    1,
    Number(element.textLayout?.lineCount || 0),
    String(element.text || "").split(/\r?\n/gu).length,
  );
}

function fontSize(element) {
  return Number(element.resolvedFontSize || element.resolvedTextStyle?.fontSize || 0);
}

function innerHeight(element) {
  const [, , , height = 0] = element.bbox || [];
  const insets = element.resolvedTextStyle?.insets || {};
  return Math.max(1, Number(height) - Number(insets.top || 0) - Number(insets.bottom || 0));
}

function isBodyElement(element) {
  const [, y = 0, , height = 0] = element.bbox || [];
  return Boolean(element.text) && y < BODY_BOTTOM && y + height > BODY_TOP;
}

function isExplanatoryElement(element) {
  const name = String(element.name || "");
  return isBodyElement(element)
    && EXPLANATORY_NAME.test(name)
    && !AUXILIARY_NAME.test(name)
    && !TABLE_CELL_NAME.test(name);
}

function textMetric(element) {
  const [x = 0, y = 0, width = 0, height = 0] = element.bbox || [];
  const text = String(element.text || "");
  const size = fontSize(element);
  const estimatedCharactersPerLine = Math.max(1, width / Math.max(1, size * 1.05));
  const estimatedWrappedLines = text
    .split(/\r?\n/gu)
    .reduce(
      (sum, rawLine) => sum + Math.max(1, Math.ceil([...normalizedText(rawLine)].length / estimatedCharactersPerLine)),
      0,
    );
  const lines = Math.max(lineCount(element), estimatedWrappedLines);
  const availableHeight = innerHeight(element);
  const estimatedTextHeight = lines * size * 1.22;
  const area = Math.max(0, width * height);
  const characters = [...normalizedText(text).replace(/[•▪■●・\s]/gu, "")].length;
  return {
    name: String(element.name || ""),
    bbox: [x, y, width, height],
    text,
    fontSize: size,
    lineCount: lines,
    bulletCount: countBullets(text),
    area,
    characters,
    utilization: Math.min(1, estimatedTextHeight / availableHeight),
  };
}

function hierarchyLevels(elements) {
  const levels = new Set(elements
    .filter((element) => fontSize(element) > 0)
    .map((element) => {
      const name = String(element.name || "");
      if (DETAIL_TEXT_ROLE_NAME.test(name) && !PRIMARY_TEXT_ROLE_NAME.test(name)) return "detail";
      if (SECONDARY_TEXT_ROLE_NAME.test(name)) return "secondary";
      if (PRIMARY_TEXT_ROLE_NAME.test(name)) return fontSize(element) >= 19 ? "primary" : "secondary";
      const size = fontSize(element);
      return size >= 19 ? "primary" : size >= 16 ? "secondary" : "detail";
    }));
  return [...levels];
}

function coverageForSlide(blueprintSlide) {
  const sourceFacts = Number(blueprintSlide?.contentCoverage?.sourceFacts || 0);
  const usedFacts = Number(blueprintSlide?.contentCoverage?.usedFacts || 0);
  if (sourceFacts <= 0) return null;
  return Math.min(1, usedFacts / sourceFacts);
}

function peerGroupKey(name) {
  return String(name || "").replace(/(?:-\d+)+$/u, "");
}

function inspectSlide(layout, blueprintSlide, slideNumber) {
  const bodyElements = (layout.elements || []).filter(isBodyElement);
  const explanatory = (layout.elements || []).filter(isExplanatoryElement).map(textMetric);
  const warnings = [];
  const errors = [];
  let penalty = 0;

  const underfilled = explanatory.filter((item) => (
    item.area >= 45_000
    && item.bbox[3] >= 68
    && item.characters > 0
    && item.utilization < 0.52
  ));
  if (underfilled.length > 0) {
    const points = Math.min(12, underfilled.length * 3);
    penalty += points;
    warnings.push({
      code: "UNDERFILLED_CONTENT_REGION",
      count: underfilled.length,
      elements: underfilled.map((item) => item.name),
      penalty: points,
      repair: coverageForSlide(blueprintSlide) !== null && coverageForSlide(blueprintSlide) < 0.8
        ? "Recover omitted source-backed detail and express it as heading, explanation, and bullets."
        : "Do not invent detail; shrink or rebalance the region if the source has no more evidence.",
    });
  }

  const averageUtilization = explanatory.length > 0
    ? explanatory.reduce((sum, item) => sum + item.utilization, 0) / explanatory.length
    : 1;
  if (explanatory.length >= 3 && averageUtilization < 0.45) {
    penalty += 6;
    warnings.push({
      code: "LOW_EXPLANATORY_UTILIZATION",
      value: Number(averageUtilization.toFixed(3)),
      penalty: 6,
      repair: "Add source-backed mechanism or evidence, or reduce the allocated explanatory height.",
    });
  } else if (explanatory.length >= 3 && averageUtilization < 0.55) {
    penalty += 3;
    warnings.push({
      code: "LOW_EXPLANATORY_UTILIZATION",
      value: Number(averageUtilization.toFixed(3)),
      penalty: 3,
      repair: "Use the available region for source-backed explanations and structured bullets, or rebalance it.",
    });
  }

  const coverage = coverageForSlide(blueprintSlide);
  if (coverage !== null && coverage < 0.8) {
    const points = coverage < 0.5 ? 14 : Math.max(4, Math.ceil((0.8 - coverage) * 30));
    penalty += points;
    warnings.push({
      code: "LOW_SOURCE_UTILIZATION",
      value: Number(coverage.toFixed(3)),
      penalty: points,
      omittedFacts: blueprintSlide?.contentCoverage?.omittedFacts || [],
      repair: "Restore source-backed facts that support the lead before expanding whitespace or adding decoration.",
    });
  }

  const levels = hierarchyLevels(bodyElements);
  if (bodyElements.length >= 8 && levels.length < 3) {
    penalty += 7;
    warnings.push({
      code: "FLAT_TEXT_HIERARCHY",
      levels,
      penalty: 7,
      repair: "Separate section heading, primary claim, and explanation through font size and weight.",
    });
  }

  const peerGroups = new Map();
  for (const item of explanatory) {
    const key = peerGroupKey(item.name);
    if (!peerGroups.has(key)) peerGroups.set(key, []);
    peerGroups.get(key).push(item);
  }
  const unstructuredPeerGroups = [...peerGroups.entries()]
    .filter(([key, items]) => (
      items.length >= 3
      && !TABLE_ROLE_NAME.test(key)
      && items.filter((item) => item.lineCount >= 2).length >= 2
      && items.filter((item) => item.bulletCount >= 2).length < Math.ceil(items.length / 2)
      && LIST_ROLE_NAME.test(key)
    ))
    .map(([key]) => key);
  if (unstructuredPeerGroups.length > 0) {
    const points = Math.min(8, unstructuredPeerGroups.length * 4);
    penalty += points;
    warnings.push({
      code: "PEER_CONTENT_NOT_STRUCTURED",
      groups: unstructuredPeerGroups,
      penalty: points,
      repair: "Use parallel bullets or another explicit sibling structure for items at the same level.",
    });
  }

  const longFlatText = explanatory.filter((item) => (
    item.characters >= 90
    && item.lineCount >= 3
    && item.bulletCount < 2
    && !TABLE_ROLE_NAME.test(item.name)
  ));
  if (longFlatText.length > 0) {
    const points = Math.min(9, longFlatText.length * 3);
    penalty += points;
    warnings.push({
      code: "UNSTRUCTURED_LONG_TEXT",
      elements: longFlatText.map((item) => item.name),
      penalty: points,
      repair: "Split the prose into a parent statement and two to four parallel supporting bullets.",
    });
  }

  const score = Math.max(0, 100 - penalty);
  if (score < 75) {
    errors.push({
      code: "STRUCTURE_DENSITY_CRITICAL",
      score,
      repair: "Recompose the slide; do not fill empty space with unsupported text.",
    });
  }

  return {
    slide: slideNumber,
    score,
    passed: score >= 85 && errors.length === 0,
    metrics: {
      bodyTextElements: bodyElements.length,
      explanatoryRegions: explanatory.length,
      underfilledRegions: underfilled.length,
      averageExplanatoryUtilization: Number(averageUtilization.toFixed(3)),
      hierarchyLevels: levels,
      sourceCoverage: coverage === null ? null : Number(coverage.toFixed(3)),
    },
    warnings,
    errors,
  };
}

export function analyzeStructureDensity(layouts, blueprint = null) {
  const blueprintSlides = blueprint?.deck?.slides || [];
  const slides = layouts.map((layout, index) => inspectSlide(layout, blueprintSlides[index], index + 1));
  const score = slides.length > 0
    ? Math.round(slides.reduce((sum, slide) => sum + slide.score, 0) / slides.length)
    : 100;
  const warnings = slides.reduce((sum, slide) => sum + slide.warnings.length, 0);
  const errors = slides.reduce((sum, slide) => sum + slide.errors.length, 0);
  return {
    schema: "consulting-slide-structure-density/v1",
    summary: {
      slides: slides.length,
      score,
      passed: score >= 85 && errors === 0 && slides.every((slide) => slide.passed),
      warnings,
      errors,
    },
    slides,
  };
}
