import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
const EMU = 914400 / 96;

const xml = (value) => String(value ?? "")
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&apos;");
const color = (value, fallback = "FFFFFF") => String(value || fallback).replace(/^#/u, "").toUpperCase();
const emu = (value) => Math.round(Number(value || 0) * EMU);

class TextValue {
  constructor(shape) { this.shape = shape; this.style = {}; }
  toString() { return this.shape.textValue; }
}

class Shape {
  constructor(spec) {
    this.spec = spec;
    this.textValue = "";
    this.textObject = new TextValue(this);
  }
  set text(value) {
    this.textValue = Array.isArray(value) ? value.map((item) => item?.text ?? item).join("") : String(value ?? "");
  }
  get text() { return this.textObject; }
}

class ShapeCollection {
  constructor(slide) { this.slide = slide; }
  add(spec) {
    const shape = new Shape(spec);
    this.slide.items.push(shape);
    return shape;
  }
  connect(from, to, options = {}) {
    const a = from.spec.position;
    const b = to.spec.position;
    return this.add({
      geometry: "line",
      name: `connector-${this.slide.items.length + 1}`,
      position: {
        left: a.left + a.width,
        top: a.top + a.height / 2,
        width: Math.max(1, b.left - (a.left + a.width)),
        height: b.top + b.height / 2 - (a.top + a.height / 2),
      },
      fill: "none",
      line: options.line || { fill: "#A8B8C7", width: 2 },
    });
  }
}

class Slide {
  constructor(presentation) {
    this.presentation = presentation;
    this.items = [];
    this.background = { fill: "#FFFFFF" };
    this.shapes = new ShapeCollection(this);
  }
  async export({ format }) {
    if (format !== "layout") throw new Error(`Portable slide export only supports layout, received: ${format}`);
    const value = JSON.stringify({
      width: this.presentation.width,
      height: this.presentation.height,
      elements: this.items.map((shape) => ({
        type: shape.spec.geometry === "line" ? "line" : "shape",
        name: shape.spec.name,
        geometry: shape.spec.geometry || "rect",
        position: shape.spec.position,
        text: shape.textValue,
        fill: shape.spec.fill,
        line: shape.spec.line,
        textStyle: shape.textObject.style,
      })),
    }, null, 2);
    return new Blob([value], { type: "application/json" });
  }
}

class Slides {
  constructor(presentation) { this.presentation = presentation; this.items = []; }
  add() { const slide = new Slide(this.presentation); this.items.push(slide); return slide; }
}

export class Presentation {
  static create({ slideSize }) { return new Presentation(slideSize); }
  constructor(slideSize) {
    this.width = slideSize.width;
    this.height = slideSize.height;
    this.slides = new Slides(this);
  }
  async export({ slide, format, scale = 1 }) {
    if (format !== "png") throw new Error(`Portable presentation export only supports png, received: ${format}`);
    return new Blob([renderPng(slide, this.width, this.height, scale)], { type: "image/png" });
  }
}

// Kept for API compatibility with the reference runtime's preflight contract.
export class FileBlob extends Blob {}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4); checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function zipArchive(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const [name, value] of files) {
    const filename = Buffer.from(name.replaceAll("\\", "/"), "utf8");
    const data = Buffer.isBuffer(value) ? value : Buffer.from(value);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8); local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22); local.writeUInt16LE(filename.length, 26);
    localParts.push(local, filename, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8); central.writeUInt16LE(0, 10); central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(filename.length, 28); central.writeUInt32LE(offset, 42);
    centralParts.push(central, filename);
    offset += local.length + filename.length + data.length;
  }
  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.size, 8); end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(centralDirectory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, centralDirectory, end]);
}

function renderPng(slide, canvasWidth, canvasHeight, scale) {
  const width = Math.max(1, Math.round(canvasWidth * scale / 2));
  const height = Math.max(1, Math.round(canvasHeight * scale / 2));
  const pixels = Buffer.alloc(width * height * 4, 255);
  const put = (x, y, rgba) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const offset = (y * width + x) * 4;
    pixels[offset] = rgba[0]; pixels[offset + 1] = rgba[1]; pixels[offset + 2] = rgba[2]; pixels[offset + 3] = 255;
  };
  const rgb = (value) => {
    const hex = color(value);
    return [Number.parseInt(hex.slice(0, 2), 16), Number.parseInt(hex.slice(2, 4), 16), Number.parseInt(hex.slice(4, 6), 16)];
  };
  const sx = width / canvasWidth; const sy = height / canvasHeight;
  for (const shape of slide.items) {
    const p = shape.spec.position || {};
    const x0 = Math.round(p.left * sx); const y0 = Math.round(p.top * sy);
    const x1 = Math.round((p.left + p.width) * sx); const y1 = Math.round((p.top + p.height) * sy);
    if (shape.spec.geometry === "line") {
      const ink = rgb(shape.spec.line?.fill || "#A8B8C7");
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= steps; i += 1) put(Math.round(x0 + (x1 - x0) * i / steps), Math.round(y0 + (y1 - y0) * i / steps), ink);
    } else if (shape.spec.fill && shape.spec.fill !== "none") {
      const ink = rgb(shape.spec.fill);
      for (let y = Math.max(0, y0); y < Math.min(height, y1); y += 1) {
        for (let x = Math.max(0, x0); x < Math.min(width, x1); x += 1) put(x, y, ink);
      }
    }
  }
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) pixels.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

function shapeXml(shape, id) {
  const spec = shape.spec; const p = spec.position || {};
  const geometryMap = { rect: "rect", ellipse: "ellipse", rightArrow: "rightArrow", downArrow: "downArrow", homePlate: "homePlate", line: "line" };
  const geometry = geometryMap[spec.geometry] || "rect";
  const lineFill = spec.line?.fill === "none" || spec.line?.width === 0 ? "<a:noFill/>" : `<a:solidFill><a:srgbClr val="${color(spec.line?.fill, "A8B8C7")}"/></a:solidFill>`;
  const fill = spec.fill === "none" ? "<a:noFill/>" : `<a:solidFill><a:srgbClr val="${color(spec.fill)}"/></a:solidFill>`;
  const style = shape.textObject.style || {};
  const paragraphs = shape.textValue.split("\n").map((line) => `<a:p><a:pPr algn="${style.alignment === "center" ? "ctr" : style.alignment === "right" ? "r" : "l"}"/><a:r><a:rPr lang="ja-JP" sz="${Math.round(Number(style.fontSize || 16) * 100)}" b="${style.bold ? 1 : 0}"><a:solidFill><a:srgbClr val="${color(style.color, "172235")}"/></a:solidFill><a:latin typeface="${xml(style.typeface || "Noto Sans JP")}"/><a:ea typeface="${xml(style.typeface || "Noto Sans JP")}"/></a:rPr><a:t>${xml(line)}</a:t></a:r></a:p>`).join("");
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${xml(spec.name || `Shape ${id}`)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm${p.verticalFlip ? ' flipV="1"' : ""}><a:off x="${emu(p.left)}" y="${emu(p.top)}"/><a:ext cx="${Math.max(1, emu(p.width))}" cy="${Math.max(1, emu(p.height))}"/></a:xfrm><a:prstGeom prst="${geometry}"><a:avLst/></a:prstGeom>${fill}<a:ln w="${Math.max(1, emu(spec.line?.width || 1))}">${lineFill}</a:ln></p:spPr>${shape.textValue ? `<p:txBody><a:bodyPr wrap="square" anchor="ctr"/><a:lstStyle/>${paragraphs}</p:txBody>` : ""}</p:sp>`;
}

async function writePackage(presentation, destination) {
  const files = new Map();
  const write = async (file, value) => files.set(file, value);
  const slideCount = presentation.slides.items.length;
  await write("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>${Array.from({ length: slideCount }, (_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join("")}<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/></Types>`);
  await write("_rels/.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`);
  await write("ppt/presentation.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${Array.from({ length: slideCount }, (_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join("")}</p:sldIdLst><p:sldSz cx="${emu(presentation.width)}" cy="${emu(presentation.height)}" type="screen16x9"/></p:presentation>`);
  await write("ppt/_rels/presentation.xml.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>${Array.from({ length: slideCount }, (_, i) => `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`).join("")}</Relationships>`);
  await write("ppt/slideMasters/slideMaster1.xml", `<?xml version="1.0" encoding="UTF-8"?><p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:sldLayoutIdLst><p:sldLayoutId id="1" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`);
  await write("ppt/slideMasters/_rels/slideMaster1.xml.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>`);
  await write("ppt/slideLayouts/slideLayout1.xml", `<?xml version="1.0" encoding="UTF-8"?><p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld></p:sldLayout>`);
  await write("ppt/slideLayouts/_rels/slideLayout1.xml.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`);
  await write("ppt/theme/theme1.xml", `<?xml version="1.0" encoding="UTF-8"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Portable"><a:themeElements><a:clrScheme name="Portable"><a:dk1><a:srgbClr val="172235"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="12385B"/></a:dk2><a:lt2><a:srgbClr val="F4F6F8"/></a:lt2>${["267FB5","69A9CF","D9485F","A8B8C7","185A8D","DCEEF7"].map((v, i) => `<a:accent${i + 1}><a:srgbClr val="${v}"/></a:accent${i + 1}>`).join("")}<a:hlink><a:srgbClr val="267FB5"/></a:hlink><a:folHlink><a:srgbClr val="185A8D"/></a:folHlink></a:clrScheme><a:fontScheme name="Portable"><a:majorFont><a:latin typeface="Noto Sans JP"/><a:ea typeface="Noto Sans JP"/></a:majorFont><a:minorFont><a:latin typeface="Noto Sans JP"/><a:ea typeface="Noto Sans JP"/></a:minorFont></a:fontScheme><a:fmtScheme name="Portable"><a:fillStyleLst/><a:lnStyleLst/><a:effectStyleLst/><a:bgFillStyleLst/></a:fmtScheme></a:themeElements></a:theme>`);
  for (const [index, slide] of presentation.slides.items.entries()) {
    await write(`ppt/slides/slide${index + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${color(slide.background.fill)}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${slide.items.map((item, i) => shapeXml(item, i + 2)).join("")}</p:spTree></p:cSld></p:sld>`);
    await write(`ppt/slides/_rels/slide${index + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>`);
  }
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, zipArchive(files));
}

export class PresentationFile {
  static async exportPptx(presentation) {
    return { save: async (destination) => writePackage(presentation, destination) };
  }
}
