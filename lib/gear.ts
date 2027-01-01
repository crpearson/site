import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { slugify } from "@/lib/methodology";

/**
 * Optional `image` and `imageAlt` on a gear note: a path under `public/` plus alt text.
 * Set both to show the photo in a light card with a copper border. Width and height come from the file.
 * Leave both empty and the page renders nothing and reserves no space.
 */

export type GearSpec = {
  name: string;
  value: string;
};

export type GearImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

export type GearItem = {
  slug: string;
  title: string;
  titleId: string;
  order: number;
  quantity: string | null;
  blurb: string;
  specs: GearSpec[];
  price: string;
  buyUrl: string;
  image: GearImage | null;
};

const INTRO =
  "This is the gear I actually fly, and most of it isn't cheap. If you're shopping on a budget, there are better places to look, and I'm happy with what I've got, so I'm not hunting for cheaper stand-ins. None of the buy links below are affiliate links; I don't make a dime from them and I like it that way, so click through or search on your own, whatever works for you.";

const PRICE = /^\$\d{1,3}(?:,\d{3})*(?:\.\d{2}) \(checked Dec (?:[679]|10), 2026\)$/;

const APPROVED: Record<
  string,
  { order: number; title: string; quantity: string | null; price: string; buyUrl: string; blurb: string }
> = {
  "chargery-s1500-v3": {
    order: 1,
    title: "Chargery S1500 V3",
    quantity: null,
    price: "$279.99 (checked Dec 6, 2026)",
    buyUrl: "https://www.progressiverc.com/products/chargery-s1500-power-supply",
    blurb:
      "This thing puts out a lot of power. My favorite part is the display: it shows the watts and amps I'm pulling in real time, so I always know what my chargers are asking for. You can also tweak the output voltage, which lets me dial it in for the best efficiency with my iCharger DX8s. My one gripe is the fan. It doesn't ramp up as needed. It kicks on at full speed, runs for a bit, then shuts off, over and over. In the garage I don't care. In the house it gets old fast. The good news is that the temperature at which the fan kicks on is adjustable. Raising it should cut down on the cycling indoors, and I'm trying that now.",
  },
  "icharger-dx8": {
    order: 2,
    title: "iCharger DX8",
    quantity: "x2",
    price: "$249.99 (checked Dec 6, 2026)",
    buyUrl: "https://www.progressiverc.com/collections/lipo-chargers/products/icharger-dx8",
    blurb:
      "These are well-regarded chargers, and you can see it in the build quality. The most important feature for me is logging. Every charge gets recorded, so I can track my packs over time and keep my parallel charging safe. The annoying part is that I have to pull the microSD card after every storage-charge session to get the logs off. I'm fixing that with a Raspberry Pi that will pull the logs automatically over USB. I don't run any 8S packs yet. I bought the DX8 to future-proof, so I won't have to replace my chargers when I do.",
  },
  "hglrc-thor-6-port": {
    order: 3,
    title: "HGLRC Thor 6 Port Balance Board Pro",
    quantity: "x4",
    price: "$37.99 (checked Dec 6, 2026)",
    buyUrl:
      "https://www.hglrc.com/collections/charger/products/hglrc-thor-6-port-lipo-battery-balance-charger-board-pro-40a-xt60-xt30-plug-2-6s-integrated-with-lipo-discharger-for-imax-b6-isdt-q6-nano-hota-d6-pro-p6",
    blurb:
      "Honestly, I bought these mostly because every port is fused, and they look cool. The fuses give me peace of mind when I'm charging in parallel. They work great and look good doing it.",
  },
  "divimath-goggle-2": {
    order: 4,
    title: "Divimath Goggle 2",
    quantity: null,
    price: "$1,299.00 (checked Dec 6, 2026)",
    buyUrl: "https://www.divimath.com/products/divimath-goggle-2",
    blurb:
      "These goggles are NDAA compliant, which matters to me. In this hobby it's hard to find gear that isn't made in China, so when a good option exists, I'll pay a little more for it. Beyond that, they're a Swiss Army knife. My main video system is HDZero digital, and these are my go-to goggles for it. When I want analog, I use the analog receiver. Right now that's for whoops, and maybe soon for a high-power long-range analog rig I've got coming up. One pair of goggles covers all of it.",
  },
  "truerc-x-air-58-mk-ii-hdzero": {
    order: 5,
    title: "TrueRC X-AIR 5.8 MK II goggle antennas",
    quantity: null,
    price: "$89.99 (checked Dec 6, 2026)",
    buyUrl: "https://truerc.com/55247-x-air-58-mk-ii-pair-hdzero-goggles",
    blurb:
      "These are my goggle antennas: the combo stubby set in RHCP. I like them because they're designed and made in Quebec, Canada, not China. TrueRC has a good reputation for high-quality, high-gain antennas, and it tests every antenna for SWR, impedance and radiation pattern before it ships. The X-AIR patch sits low on the goggles and slides right onto the rails, and the knurled SMA connectors tighten by hand.",
  },
  "radiosky-v12-cnc-max-brown-gold": {
    order: 6,
    title: "Radiosky V12 CNC MAX transmitter",
    quantity: null,
    price: "$209.99 (checked Dec 7, 2026)",
    buyUrl: "https://shop.crashcartfpv.com/products/helloradiosky-v12-cncmax-radio-transmitter-mode-2?variant=67701836152981",
    blurb:
      "This is the radio I'm flying most right now, mostly so I can get used to it. It's compact, so it's easy to toss in a bag for a trip. It's dual-band ELRS. It doesn't do Gemini, which would be nice, but I don't need it. The gimbals are a different size from the ones on my TX15 Max, so switching between the two takes a little adjustment. I'm keeping both.",
  },
  "radiomaster-tx15-max-elrs-m2": {
    order: 7,
    title: "RadioMaster TX15 MAX transmitter",
    quantity: null,
    price: "$219.99 (checked Dec 7, 2026)",
    buyUrl: "https://radiomasterrc.com/products/tx15-max-radio-controller-elrs-m2?variant=46617624051904",
    blurb:
      "This is just about the perfect full-sized transmitter. It's dual-band ELRS, and the full-size JR module bay is handy if you fly different systems. I've used Crossfire for long range, but I'm moving to ELRS 900 MHz only. Like the V12, it doesn't do Gemini, which would be nice but isn't required. The gimbals feel different from the V12's, but it only takes a little adjustment to go back and forth, and I keep both in the rotation.",
  },
  "hdzero-freestyle-v2-kit": {
    order: 8,
    title: "HDZero Freestyle V2 kit",
    quantity: null,
    price: "$169.99 (checked Dec 9, 2026)",
    buyUrl: "https://hdzero.us/products/hdzero-freestyle-v2-kit?variant=46011018215573",
    blurb:
      "This is my go-to video system. It puts out an HDZero signal at 1 W and runs at 90 fps, and the resolution and image quality are good enough for me to enjoy. Chris Rosser tested it and measured over 1 W on the low channels. I wish the camera did 16:9, but it doesn't. The stock antenna is fragile, so I swap it out. Even so, the kit still beats buying the VTX and Nano 90 camera separately.",
  },
  "truerc-singularity-58-ufl-lite-rhcp-72mm": {
    order: 9,
    title: "TrueRC Singularity 5.8 GHz antenna",
    quantity: null,
    price: "$19.99 (checked Dec 9, 2026)",
    buyUrl: "https://pyrodrone.com/products/truerc-singularity-5-8ghz-u-fl-lite-rhcp-72mm?variant=32993026801707",
    blurb:
      "These are the antennas I run on my HDZero VTX now. The one that comes in the kit has a nice form factor and works well, but it's fragile. The Singularity works just as well and holds up much better. I like that they're designed and made in Quebec, Canada, not China, and TrueRC tests every antenna for SWR, impedance and radiation pattern before it ships.",
  },
  "impulserc-apex-evo-5": {
    order: 10,
    title: "ImpulseRC Apex Evo 5\" Squashed X",
    quantity: null,
    price: "$106.99 (checked Dec 10, 2026)",
    buyUrl: "https://www.racedayquads.com/products/impulserc-apex-evo-5-hd-freestyle-frame-kit",
    blurb:
      "This is the frame I fly. I like it because it's excellent without being fancy. There's an elegant simplicity to it that I really enjoy, when so many frames feel over-engineered these days. I don't fly the DJI O4 Pro, so I appreciate that this frame doesn't have the enormous head that system needs. ImpulseRC is out of business now, but I have a stash of kits that should keep me going indefinitely, and if I ever run out, I can cut my own frame parts. I have no intention of ever changing frames. I designed most of the 3D-printed parts I use on it, to fit the video system and antenna and to protect the arms.\n\nA note on the SoloGood copies: the frame parts are very close to the original, but you can now only get the O4 Pro version, which is 4 mm taller to fit DJI's enormous camera. Cutting down the standoffs won't really fix it, because the camera plates are taller too. If you want compatible carbon plates, SoloGood works. As a frame kit, though, it's moved a long way from the original design to fit that camera.",
  },
};

function assertPublicCopy(text: string, where: string) {
  if (/grabcad\.com/i.test(text)) throw new Error(`${where} must not link a GrabCAD profile`);
  if (/clifford pearson|cliff\.pearson/i.test(text)) throw new Error(`${where} must stay on the public name`);
}

function field(data: Record<string, string>, key: string, file: string): string {
  const value = data[key]?.trim() ?? "";
  if (!value) throw new Error(`${file} is missing front matter ${key}`);
  return value;
}

function parseFrontMatter(raw: string, file: string): { data: Record<string, string>; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) throw new Error(`${file} is missing front matter`);
  const data: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const sep = trimmed.indexOf(":");
    if (sep === -1) throw new Error(`${file} has a bad front matter line`);
    const key = trimmed.slice(0, sep).trim();
    let value = trimmed.slice(sep + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    data[key] = value;
  }
  return { data, body: raw.slice(match[0].length) };
}

function parseSpecs(table: string, file: string): GearSpec[] {
  const lines = table
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 3 || !lines[0].startsWith("|") || !lines[1].includes("---")) {
    throw new Error(`${file} is missing a spec table`);
  }
  const rows = lines.slice(2).map((line) => {
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (cells.length !== 2 || !cells[0] || !cells[1]) throw new Error(`${file} has a bad spec row`);
    return { name: cells[0], value: cells[1] };
  });
  if (rows.length < 4 || rows.length > 7) throw new Error(`${file} needs 4 to 7 spec rows`);
  return rows;
}

function splitNote(body: string, file: string, title: string): { blurb: string; specs: GearSpec[] } {
  const lines = body.replace(/^\uFEFF/, "").split("\n");
  const heading = lines[0]?.trim() ?? "";
  if (heading !== `# ${title}`) throw new Error(`${file} H1 must match the title`);
  let index = 1;
  while (index < lines.length && lines[index].trim() === "") index += 1;
  const blurbLines: string[] = [];
  while (index < lines.length && !lines[index].trim().startsWith("|")) {
    blurbLines.push(lines[index]);
    index += 1;
  }
  const blurb = blurbLines.join("\n").trim();
  if (!blurb) throw new Error(`${file} is missing its blurb`);
  const table = lines.slice(index).join("\n").trim();
  if (!table) throw new Error(`${file} is missing a spec table`);
  return { blurb, specs: parseSpecs(table, file) };
}

function jpegSize(buffer: Buffer, file: string): { width: number; height: number } {
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buffer[offset + 1];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    }
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    offset += 2 + buffer.readUInt16BE(offset + 2);
  }
  throw new Error(`${file} image is missing its size`);
}

function webpSize(buffer: Buffer, file: string): { width: number; height: number } {
  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const tag = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const data = offset + 8;
    if (tag === "VP8X" && data + 10 <= buffer.length) {
      return {
        width: 1 + buffer.readUIntLE(data + 4, 3),
        height: 1 + buffer.readUIntLE(data + 7, 3),
      };
    }
    if (tag === "VP8 " && data + 10 <= buffer.length) {
      return {
        width: buffer.readUInt16LE(data + 6) & 0x3fff,
        height: buffer.readUInt16LE(data + 8) & 0x3fff,
      };
    }
    if (tag === "VP8L" && data + 5 <= buffer.length) {
      const bits = buffer.readUInt32LE(data + 1);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    offset += 8 + size + (size & 1);
  }
  throw new Error(`${file} image is missing its size`);
}

function pngSize(buffer: Buffer, file: string): { width: number; height: number } {
  if (buffer.toString("ascii", 12, 16) !== "IHDR") throw new Error(`${file} image is missing its size`);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function imageSize(buffer: Buffer, file: string): { width: number; height: number } {
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return jpegSize(buffer, file);
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    return webpSize(buffer, file);
  }
  if (buffer[0] === 0x89 && buffer.toString("ascii", 1, 4) === "PNG") return pngSize(buffer, file);
  throw new Error(`${file} image must be a webp, jpeg, or png`);
}

function gearImage(data: Record<string, string>, file: string): GearImage | null {
  const src = data.image?.trim() ?? "";
  const alt = data.imageAlt?.trim() ?? "";
  if (!src && !alt) return null;
  if (!src || !alt) throw new Error(`${file} image and imageAlt must both be set, or both empty`);
  if (!src.startsWith("/") || src.startsWith("//") || src.includes("..")) {
    throw new Error(`${file} image must be a path under public/`);
  }
  const root = path.resolve(process.cwd(), "public") + path.sep;
  const abs = path.resolve(process.cwd(), "public", src.replace(/^\/+/, ""));
  if (!abs.startsWith(root) || !existsSync(abs)) throw new Error(`${file} image is missing: ${src}`);
  const size = imageSize(readFileSync(abs), file);
  if (size.width < 1 || size.height < 1) throw new Error(`${file} image has a bad size`);
  return { src, alt, width: size.width, height: size.height };
}

function loadGear(file: string): GearItem {
  const slug = file.replace(/\.md$/, "");
  const approved = APPROVED[slug];
  if (!approved) throw new Error(`${file} is not a gear note`);
  const full = path.join(process.cwd(), "content/gear", file);
  const raw = readFileSync(full, "utf8");
  assertPublicCopy(raw, file);
  const { data, body } = parseFrontMatter(raw, file);
  const title = field(data, "title", file);
  if (title !== approved.title) throw new Error(`${file} title does not match`);
  const order = Number(field(data, "order", file));
  if (order !== approved.order) throw new Error(`${file} order does not match`);
  const quantity = data.quantity?.trim() || null;
  if (quantity !== approved.quantity) throw new Error(`${file} quantity note does not match`);
  const price = field(data, "price", file);
  if (price !== approved.price || !PRICE.test(price)) throw new Error(`${file} price line does not match`);
  const buyUrl = field(data, "buy", file);
  if (buyUrl !== approved.buyUrl) throw new Error(`${file} buy link does not match`);
  let buy: URL;
  try {
    buy = new URL(buyUrl);
  } catch {
    throw new Error(`${file} buy link is not a URL`);
  }
  if (buy.protocol !== "https:") throw new Error(`${file} buy link must be https`);
  const { blurb, specs } = splitNote(body.trim(), file, title);
  if (blurb !== approved.blurb) throw new Error(`${file} blurb does not match the approved text`);
  const banned = ["unverified", "Photo coming soon", "Out of stock", "Sold out", "Swaytronic", "XT-80", "2.86 kg", "v1.17"];
  const visible = `${title}\n${blurb}\n${specs
    .filter(
      (spec) =>
        !(
          spec.name === "Availability" &&
          /^Sold out at [A-Za-z0-9].* \(checked Dec 10, 2026\)$/.test(spec.value)
        ),
    )
    .map((spec) => `${spec.name} ${spec.value}`)
    .join("\n")}`;
  for (const phrase of banned) {
    if (visible.includes(phrase)) throw new Error(`${file} includes ${phrase}`);
  }
  if (/!\[[^\]]*\]\(/.test(body)) throw new Error(`${file} must not embed an image`);
  return {
    slug,
    title,
    titleId: slugify(title),
    order,
    quantity,
    blurb,
    specs,
    price,
    buyUrl,
    image: gearImage(data, file),
  };
}

export function gearIntro(): string {
  const text = readFileSync(path.join(process.cwd(), "content/gear/index.md"), "utf8").trim();
  if (text !== INTRO) throw new Error("Gear intro must stay the one approved line");
  return text;
}

export function listGear(): GearItem[] {
  const dir = path.join(process.cwd(), "content/gear");
  const files = readdirSync(dir).filter(
    (name) => name.endsWith(".md") && name !== "index.md" && name !== "README.md",
  );
  const expected = Object.keys(APPROVED).sort();
  const found = files.map((name) => name.replace(/\.md$/, "")).sort();
  if (found.join() !== expected.join()) throw new Error("Gear notes do not match the approved list");
  return files.map((name) => loadGear(name)).sort((a, b) => a.order - b.order);
}
