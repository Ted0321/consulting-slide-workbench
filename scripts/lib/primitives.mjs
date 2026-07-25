import { fitTextFontSize } from "./text-fit.mjs";

export const W = 1920;
export const H = 1080;
export const FONT = "Noto Sans JP";

export const C = {
  navy: "#12385B",
  deepBlue: "#185A8D",
  blue: "#267FB5",
  midBlue: "#69A9CF",
  paleBlue: "#DCEEF7",
  faintBlue: "#F1F7FA",
  white: "#FFFFFF",
  ink: "#172235",
  muted: "#5F7085",
  line: "#A8B8C7",
  lightLine: "#D6E0E8",
  panel: "#F4F6F8",
  red: "#D9485F",
  paleRed: "#FBE9EC",
};

export function addShape(slide, {
  geometry = "rect",
  name,
  x,
  y,
  w,
  h,
  fill = C.white,
  line = C.line,
  lineWidth = 1,
  text = "",
  fontSize = 16,
  fontFit = null,
  color = C.ink,
  bold = false,
  align = "left",
  valign = "middle",
  insets = { top: 7, right: 9, bottom: 7, left: 9 },
}) {
  const shape = slide.shapes.add({
    geometry,
    name,
    position: { left: x, top: y, width: w, height: h },
    fill,
    line: {
      style: "solid",
      fill: line === "none" ? "none" : line,
      width: line === "none" ? 0 : lineWidth,
    },
  });
  if (text !== "") {
    const resolvedFontSize = fontFit && !Array.isArray(text)
      ? fitTextFontSize({
        text: String(text),
        width: w,
        height: h,
        insets,
        minSize: fontFit.minSize ?? fontSize,
        maxSize: fontFit.maxSize ?? fontSize,
        step: fontFit.step ?? 0.5,
        lineHeight: fontFit.lineHeight ?? 1.22,
        safetyRatio: fontFit.safetyRatio ?? 0.94,
      })
      : fontSize;
    shape.text = Array.isArray(text) ? text : String(text);
    shape.text.style = {
      typeface: FONT,
      fontSize: resolvedFontSize,
      color,
      bold,
      alignment: align,
      verticalAlignment: valign,
      autoFit: "none",
      wrap: "square",
      insets,
    };
  }
  return shape;
}

export function addTextShape(slide, options) {
  return addShape(slide, {
    fill: "none",
    line: "none",
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
    ...options,
  });
}

export function bulletLines(values = []) {
  return values.filter(Boolean).map((value) => `• ${value}`).join("\n");
}

export function addHorizontalArrow(slide, { name, x, y, w, color = C.blue, h = 18 }) {
  return addShape(slide, { geometry: "rightArrow", name, x, y, w, h, fill: color, line: color });
}

export function addDownArrow(slide, { name, x, y, h, color = C.blue, w = 22 }) {
  return addShape(slide, { geometry: "downArrow", name, x, y, w, h, fill: color, line: color });
}

export function addChevron(slide, options) {
  return addShape(slide, { geometry: "homePlate", ...options });
}

export function addSectionHeading(slide, { name, x, y, w, text }) {
  addTextShape(slide, { name, x, y, w, h: 31, text, fontSize: 18, color: C.navy, bold: true });
  addShape(slide, { name: `${name}-divider`, x, y: y + 34, w, h: 1, fill: C.line, line: C.line });
}

export function addFixedFrame(slide, meta, deckLabel = "", options = {}) {
  const blueprintVersion = options.blueprintVersion || "v2";
  addShape(slide, { name: "frame-header-zone", x: 0, y: 0, w: W, h: 116, fill: C.navy, line: C.navy });
  addShape(slide, { name: "frame-header-accent", x: 0, y: 0, w: 13, h: 116, fill: C.midBlue, line: C.midBlue });
  addTextShape(slide, {
    name: "frame-eyebrow",
    x: 62,
    y: 14,
    w: 920,
    h: 23,
    text: meta.eyebrow || deckLabel || "CONSULTING SLIDE PRO",
    fontSize: 14,
    color: "#9CC7E0",
    bold: true,
  });
  addTextShape(slide, {
    name: "frame-topic-title",
    x: 62,
    y: 42,
    w: 1650,
    h: 53,
    text: meta.topicTitle,
    fontSize: 34,
    color: C.white,
    bold: true,
  });
  addTextShape(slide, {
    name: "frame-page-marker",
    x: 1760,
    y: 42,
    w: 98,
    h: 30,
    text: meta.pageMarker || meta.id,
    fontSize: 17,
    color: "#C5D6E3",
    bold: true,
    align: "right",
  });
  const leadW = meta.scopeNote ? 1455 : 1790;
  addTextShape(slide, {
    name: "frame-lead-message",
    x: 72,
    y: 134,
    w: leadW,
    h: meta.leadSupport ? 34 : 58,
    text: meta.lead,
    fontSize: 21,
    color: C.ink,
    bold: true,
  });
  if (meta.leadSupport) {
    addTextShape(slide, {
      name: "frame-lead-support",
      x: 72,
      y: 172,
      w: leadW,
      h: 28,
      text: meta.leadSupport,
      fontSize: 16,
      color: C.muted,
    });
  }
  if (meta.scopeNote) {
    addShape(slide, {
      name: "frame-scope-note",
      x: 1565,
      y: 136,
      w: 303,
      h: 62,
      fill: C.paleRed,
      line: C.red,
      text: meta.scopeNote,
      fontSize: 14,
      color: C.red,
      bold: true,
      align: "center",
      insets: { top: 7, right: 8, bottom: 7, left: 8 },
    });
  }
  addShape(slide, { name: "frame-lead-divider", x: 42, y: 220, w: 1836, h: 1, fill: C.line, line: C.line });
  addShape(slide, { name: "frame-footer-divider", x: 42, y: 977, w: 1836, h: 1, fill: C.line, line: C.line });
  addTextShape(slide, {
    name: "frame-source-note",
    x: 60,
    y: 995,
    w: 1390,
    h: 29,
    text: [meta.source?.label, meta.source?.note].filter(Boolean).join(" ／ "),
    fontSize: 11,
    color: C.muted,
  });
  addTextShape(slide, {
    name: "frame-package-label",
    x: 1460,
    y: 1000,
    w: 398,
    h: 25,
    text: `PROMPT A v3.3 | BLUEPRINT ${blueprintVersion} | VERIFIED BUILD`,
    fontSize: 11,
    color: C.muted,
    align: "right",
  });
}
