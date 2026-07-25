const ROLE_PATTERNS = [
  ["evidence", /compound-(?:.*-)?(?:metric|evidence|bar|line|diverging)/u],
  ["target", /compound-(?:.*-)?(?:target-hub|milestone|value)/u],
  ["response", /compound-(?:.*-)?(?:lever|lane|output)/u],
  ["governance", /compound-(?:.*-)?(?:governance|loop)/u],
  ["insight", /compound-(?:.*-)?insight/u],
  ["engine", /compound-(?:.*-)?(?:core|input|engine)/u],
  ["foundation", /compound-(?:.*-)?foundation/u],
  ["comparison", /compound-(?:.*-)?comparison/u],
  ["process", /compound-(?:.*-)?process-(?:stage|detail|output|lane)/u],
  ["decision", /compound-(?:.*-)?(?:decision|gate|conclusion)/u],
];

function mean(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function centroid(elements, width, height) {
  return {
    x: mean(elements.map((item) => (item.bbox[0] + item.bbox[2] / 2) / width)),
    y: mean(elements.map((item) => (item.bbox[1] + item.bbox[3] / 2) / height)),
  };
}

function cosine(left, right) {
  const dot = left.reduce((sum, value, index) => sum + value * right[index], 0);
  const leftNorm = Math.sqrt(left.reduce((sum, value) => sum + value * value, 0));
  const rightNorm = Math.sqrt(right.reduce((sum, value) => sum + value * value, 0));
  return leftNorm && rightNorm ? dot / (leftNorm * rightNorm) : 0;
}

function signatureSimilarity(left = {}, right = {}) {
  left = left || {};
  right = right || {};
  const keys = ["topology", "readingPath", "dominantAnchor", "dominantVisual", "zoneStructure", "mappingMethod"];
  const usable = keys.filter((key) => left[key] && right[key]);
  if (!usable.length) return null;
  const same = usable.filter((key) => String(left[key]) === String(right[key])).length;
  return same / usable.length;
}

export function createLayoutFingerprint(layout, { signature = null } = {}) {
  const width = Number(layout?.slide?.frame?.width || 1920);
  const height = Number(layout?.slide?.frame?.height || 1080);
  const elements = (layout?.elements || []).filter((item) => {
    const name = String(item.name || "");
    const bbox = item.bbox;
    return Array.isArray(bbox)
      && bbox.length === 4
      && !name.startsWith("frame-")
      && bbox[1] >= 238
      && bbox[1] <= 940
      && !name.endsWith("-divider");
  });
  const occupancy = Array.from({ length: 12 }, () => 0);
  for (const item of elements) {
    const cx = Math.max(0, Math.min(0.999, (item.bbox[0] + item.bbox[2] / 2) / width));
    const cy = Math.max(0, Math.min(0.999, (item.bbox[1] + item.bbox[3] / 2) / height));
    const col = Math.floor(cx * 4);
    const row = Math.floor(cy * 3);
    occupancy[row * 4 + col] += 1;
  }
  const roles = {};
  for (const [role, pattern] of ROLE_PATTERNS) {
    const matching = elements.filter((item) => pattern.test(String(item.name || "")));
    if (matching.length) roles[role] = { ...centroid(matching, width, height), count: matching.length };
  }
  const centers = elements.map((item) => ({
    x: (item.bbox[0] + item.bbox[2] / 2) / width,
    y: (item.bbox[1] + item.bbox[3] / 2) / height,
  }));
  const xSpread = centers.length ? Math.max(...centers.map((item) => item.x)) - Math.min(...centers.map((item) => item.x)) : 0;
  const ySpread = centers.length ? Math.max(...centers.map((item) => item.y)) - Math.min(...centers.map((item) => item.y)) : 0;
  return {
    schema: "consulting-slide-layout-fingerprint/v1",
    elementCount: elements.length,
    occupancy,
    roles,
    orientation: xSpread > ySpread * 1.35 ? "horizontal" : ySpread > xSpread * 1.35 ? "vertical" : "balanced",
    signature,
  };
}

export function compareLayoutFingerprints(left, right) {
  const occupancySimilarity = cosine(left.occupancy || [], right.occupancy || []);
  const sharedRoles = Object.keys(left.roles || {}).filter((role) => right.roles?.[role]);
  const roleSimilarity = sharedRoles.length
    ? mean(sharedRoles.map((role) => {
      const dx = left.roles[role].x - right.roles[role].x;
      const dy = left.roles[role].y - right.roles[role].y;
      return Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / Math.SQRT2);
    }))
    : occupancySimilarity;
  const orientationSimilarity = left.orientation === right.orientation ? 1 : 0.35;
  const actualSimilarity = occupancySimilarity * 0.35 + roleSimilarity * 0.45 + orientationSimilarity * 0.20;
  const declaredSimilarity = signatureSimilarity(left.signature, right.signature);
  const similarity = declaredSimilarity == null
    ? actualSimilarity
    : actualSimilarity * 0.60 + declaredSimilarity * 0.40;
  return {
    similarity: Number(similarity.toFixed(3)),
    actualSimilarity: Number(actualSimilarity.toFixed(3)),
    declaredSimilarity: declaredSimilarity == null ? null : Number(declaredSimilarity.toFixed(3)),
    occupancySimilarity: Number(occupancySimilarity.toFixed(3)),
    roleSimilarity: Number(roleSimilarity.toFixed(3)),
    orientationSimilarity: Number(orientationSimilarity.toFixed(3)),
    sharedRoles,
  };
}
