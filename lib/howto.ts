import { existsSync } from "node:fs";
import path from "node:path";
import { escapeHtml, figureHtml, parseProse, type ProseFigure } from "@/lib/prose";

export const EDGE_TX_THEME_SLUG = "edgetx-color-screen-theme";
export const APEX_EVO_FRAME_SLUG = "apex-evo-5-frame-assembly";

export const APEX_EVO_FRAME_COPY = {
  title: 'Apex Evo 5" frame assembly',
  summary: 'A video showing how the ImpulseRC Apex Evo 5" frame goes together.',
  intro: 'Here\'s the full assembly of the ImpulseRC Apex Evo 5" frame.',
  note: "I've reproduced this frame so I can cut it out on my own machinery. ImpulseRC, if you care about what I'm doing, contact me.",
  music: 'Music: "Meditating Beat" by Kevin MacLeod, CC0.',
} as const;

export const APEX_EVO_FRAME_VIDEO = {
  src: `/howtos/${APEX_EVO_FRAME_SLUG}/apex-evo-5-full-frame-assembly.mp4`,
  poster: `/howtos/${APEX_EVO_FRAME_SLUG}/poster.jpg`,
  width: 1920,
  height: 1080,
  label: "Part 1: Frame",
} as const;

export const APEX_EVO_PRINTED_PARTS_VIDEO = {
  src: `/howtos/${APEX_EVO_FRAME_SLUG}/apex-evo-5-printed-parts.mp4`,
  poster: `/howtos/${APEX_EVO_FRAME_SLUG}/poster-part2.jpg`,
  width: 1920,
  height: 1080,
  label: "Part 2: 3D-printed parts",
} as const;

const APEX_PRINTED_PARTS_DIR = `/howtos/${APEX_EVO_FRAME_SLUG}/printed-parts`;

const APEX_PRINTED_PART_SLUGS = [
  "truerc-singularity-antenna-mount",
  "hex-standoff-sleeve",
  "arm-tip-bumper",
  "hdzero-freestyle-v2-rear-vtx-cage",
  "capacitor-standoff-mount",
  "receiver-antenna-standoff-mount",
  "front-nose-bumper",
  "motor-skid-tall-13mm",
  "motor-skid-short-9mm",
  "truerc-singularity-antenna-mount-short",
  "camera-plate-insert-left",
  "camera-plate-insert-right",
] as const;

const APEX_PRINTED_PART_THUMBS = new Set(APEX_PRINTED_PART_SLUGS.map((slug) => `${slug}.png`));

const APEX_PRINTED_FIGURES: Record<string, ProseFigure> = {
  "prints-overview.png": {
    alt: "Apex Evo 3D-printed parts laid out, teal 95A TPU and gray GF-ABS motor skids",
    caption: "The printed set. Teal parts are 95A TPU; gray motor skids are glass-fiber-reinforced ABS at 100% infill.",
    width: 2000,
    height: 990,
    full: true,
  },
  "prints-on-frame.png": {
    alt: "Printed parts on the Apex Evo rear bay: antenna mount, hex sleeves, VTX cage, and capacitor mount",
    caption: "Rear bay with the VTX cage, capacitor mount, hex sleeves, and Singularity antenna mount.",
    width: 1440,
    height: 580,
    full: true,
  },
  "prints-on-frame-rear.png": {
    alt: "Rear view of the printed VTX cage, capacitor mount, hex sleeves, and antenna mount on the frame",
    caption: "Rear view of the same stack.",
    width: 700,
    height: 520,
    full: true,
  },
  "front-nose-bumper-installed.png": {
    alt: "Front nose bumper installed on the lower main plate, with groove and screw sections",
    caption: "Front nose bumper on the lower main plate, with the 3.05 mm groove and M3 hardware.",
    width: 2268,
    height: 756,
    full: true,
  },
  "motor-skids.png": {
    alt: "Tall 13 mm and short 9 mm motor skids",
    caption: "Tall 13 mm and short 9 mm motor skids. Print one set or the other.",
    width: 1680,
    height: 920,
    full: true,
  },
  "singularity-mount-short.png": {
    alt: "TrueRC Singularity antenna mounts, original and short, at the same 45° cup tilt",
    caption: "The short Singularity mount keeps the same 45° cup tilt on a shorter collar.",
    width: 2775,
    height: 845,
    full: true,
  },
  "camera-plate-inserts-installed.png": {
    alt: "Camera plate insert installed from the inside of the aluminum camera plate",
    caption: "Camera plate inserts press in from the inside. Print flange down.",
    width: 2080,
    height: 1170,
    full: true,
  },
};

function apexPrintedAssetPath(href: string): string | null {
  const clean = href.replace(/^\.\//, "");
  if (clean === "apex-evo-printed-parts-stl.zip" || clean === "apex-evo-printed-parts-step.zip") {
    return `${APEX_PRINTED_PARTS_DIR}/${clean}`;
  }
  const match = clean.match(/^(stl|step)\/([a-z0-9-]+)\.(stl|step)$/);
  if (!match) return null;
  const [, folder, slug, ext] = match;
  if (folder !== ext) return null;
  if (!APEX_PRINTED_PART_SLUGS.includes(slug as (typeof APEX_PRINTED_PART_SLUGS)[number])) return null;
  return `${APEX_PRINTED_PARTS_DIR}/${folder}/${slug}.${ext}`;
}

function apexPrintedDownloadHtml(href: string, title: string | null, label: string): string | null {
  const asset = apexPrintedAssetPath(href);
  if (!asset) return null;
  const file = asset.split("/").pop() ?? href;
  const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
  const button = asset.endsWith(".zip") ? ' class="howto-download"' : "";
  return `<a${button} href="${escapeHtml(asset)}" download="${escapeHtml(file)}"${titleAttr}>${label}</a>`;
}

export type HowtoSection = {
  id: string;
  title: string;
  html: string;
};

export type HowtoDoc = {
  title: string;
  titleId: string;
  introHtml: string;
  sections: HowtoSection[];
};

/** Alt text and captions for the figures in the EdgeTX theme guide. */
const FIGURES: Record<string, ProseFigure> = {
  "hero-radio-photo.jpg": {
    alt: "My copper-and-black theme on an EdgeTX radio: copper top bar, timer, channel bars and the L-dot model image",
    caption: "The theme running on my radio.",
    width: 1248,
    height: 780,
    full: true,
    eager: true,
  },
  "palette-swatches.png": {
    alt: "The 11 theme.yml colors as swatches with key names and hex values",
    caption: "The whole palette: 11 keys, SECONDARY1 and EDIT share #C66521.",
    width: 1200,
    height: 500,
    full: true,
  },
  "background-480x272.png": {
    alt: "The dark copper smoke background with verdigris at the edges, shown at 2x",
    caption: "background_480x272.png at 2x, so you can see the dithering.",
    width: 960,
    height: 544,
    pixel: true,
  },
  "logo-2x.png": {
    alt: "The theme's logo tile: the L-dot above the wordmark",
    caption: "logo.png at 2x.",
    width: 450,
    height: 256,
    pixel: true,
  },
  "screenshots-strip.png": {
    alt: "Three theme screenshots: main screen, model setup and model select",
    caption: "screenshot1-3.png: main screen, model setup, model select.",
    width: 1500,
    height: 316,
    full: true,
  },
  "radio-themes-menu.jpg": {
    alt: "The radio's Themes page with my theme selected",
    caption: "The radio's Themes page with my theme highlighted.",
    width: 1200,
    height: 800,
    full: true,
  },
  "banding-vs-smoke.jpg": {
    alt: "Simulation: a smooth dark gradient breaks into rings at RGB565, next to the dithered smoke background",
    caption: "Simulation: a smooth gradient bands on a 16-bit screen; the dithered smoke doesn't.",
    width: 1600,
    height: 600,
    full: true,
  },
  "copper-comparison.jpg": {
    alt: "Simulation: old copper #B57131 comes out tan on the screen; final #C66521 stays warmer",
    caption: "Simulation: #B57131 vs #C66521 on this screen, from photos of the real radio.",
    width: 1200,
    height: 600,
    full: true,
  },
  "center-clear-before-after.jpg": {
    alt: "Before: a faint L-dot logo in the background behind the channel values. After: a clear center with only the model image",
    caption: "Before and after: taking the logo out of the middle.",
    width: 1600,
    height: 600,
    full: true,
  },
  "model-image.png": {
    alt: "The 192x114 L-dot model image at 2x on a checkerboard and on black",
    caption: "The model image has a transparent background.",
    width: 800,
    height: 300,
    pixel: true,
  },
};

export function parseHowto(markdown: string): HowtoDoc {
  const usedFigures = new Set<string>();
  const doc = parseProse(markdown, {
    errorLabel: "HOWTO",
    image({ file }) {
      const figure = FIGURES[file];
      if (!figure) throw new Error(`HOWTO image is not in the figure set: ${file}`);
      usedFigures.add(file);
      return figureHtml(`/howtos/${EDGE_TX_THEME_SLUG}/${file}`, figure);
    },
    link({ href, title, label }) {
      if (href !== "/downloads/lost_penny.zip") return null;
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
      return `<a class="howto-download" href="${escapeHtml(href)}" download="lost_penny.zip"${titleAttr}>${label}</a>`;
    },
  });

  const missing = Object.keys(FIGURES).filter((file) => !usedFigures.has(file));
  if (missing.length) {
    throw new Error(`HOWTO figures were not used: ${missing.join(", ")}`);
  }

  const html = `${doc.introHtml}\n${doc.sections.map((section) => section.html).join("\n")}`;
  if (!html.includes('href="/downloads/lost_penny.zip"') || !html.includes("Download lost_penny.zip")) {
    throw new Error("HOWTO is missing the lost_penny.zip download link");
  }
  if (!html.includes("IG_Coffee") || !html.includes("InGage FPV")) {
    throw new Error("HOWTO is missing the IG_Coffee by InGage FPV credit");
  }
  if (!html.includes("https://github.com/EdgeTX/themes/tree/main/THEMES/ingage_coffee")) {
    throw new Error("HOWTO is missing the IG_Coffee theme link");
  }
  if (!html.includes('id="select-it-on-the-radio"')) {
    throw new Error("HOWTO is missing the select-it-on-the-radio anchor");
  }
  for (const figure of Object.values(FIGURES)) {
    if (!html.includes(escapeHtml(figure.alt)) || !html.includes(escapeHtml(figure.caption))) {
      throw new Error(`HOWTO is missing figure text: ${figure.caption}`);
    }
  }

  return doc;
}

export function parseApexEvoFrameHowto(markdown: string): HowtoDoc {
  const usedFigures = new Set<string>();
  const usedThumbs = new Set<string>();
  const doc = parseProse(markdown, {
    errorLabel: "Apex Evo HOWTO",
    image({ file, alt }) {
      if (APEX_PRINTED_PART_THUMBS.has(file)) {
        usedThumbs.add(file);
        const src = `${APEX_PRINTED_PARTS_DIR}/images/${file}`;
        return `<img class="howto-part-thumb" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" width="80" height="62" loading="lazy">`;
      }
      const figure = APEX_PRINTED_FIGURES[file];
      if (!figure) throw new Error(`Apex Evo HOWTO image is not in the figure set: ${file}`);
      usedFigures.add(file);
      return figureHtml(`${APEX_PRINTED_PARTS_DIR}/images/${file}`, figure);
    },
    link({ href, title, label }) {
      return apexPrintedDownloadHtml(href, title, label);
    },
  });
  if (doc.title !== APEX_EVO_FRAME_COPY.title) {
    throw new Error("Apex Evo HOWTO title does not match the approved copy");
  }
  if (
    doc.sections.length !== 2 ||
    doc.sections[0]?.title !== "3D-printed parts" ||
    doc.sections[1]?.title !== "Bill of materials"
  ) {
    throw new Error("Apex Evo HOWTO must keep the video copy, add 3D-printed parts, and keep the Bill of materials");
  }
  for (const text of [APEX_EVO_FRAME_COPY.intro, APEX_EVO_FRAME_COPY.note, APEX_EVO_FRAME_COPY.music]) {
    if (!markdown.includes(text)) {
      throw new Error(`Apex Evo HOWTO is missing approved copy: ${text}`);
    }
  }
  const prints = doc.sections[0]?.html ?? "";
  const requiredPrints = [
    "Designed by LostPennyFPV for the Apex Evo. Free to download and print.",
    "Print the motor skids in glass-fiber-reinforced ABS at 100% infill, and every other part in 95A TPU.",
    "The TPU parts flex, their bores press onto or slip over standoffs, and the rear VTX cage is intentionally preloaded.",
    "The tall and short motor skids are alternatives, and so are the two Singularity mounts.",
    "TrueRC Singularity Antenna Mount",
    "Hex Standoff Sleeve",
    "Arm Tip Bumper",
    "HDZero Freestyle V2 Rear VTX Cage",
    "Capacitor Standoff Mount",
    "Receiver Antenna Standoff Mount",
    "Front Nose Bumper",
    "Motor Skid, Tall 13 mm",
    "Motor Skid, Short 9 mm",
    "TrueRC Singularity Antenna Mount Short",
    "Camera Plate Insert Left",
    "Camera Plate Insert Right",
    "Bore span 31.792 mm, 5.2 mm AF hex bores, 45° stalk",
    "7.805 mm OD × 8.0 mm, 5.2 mm AF bore",
    "5.6 mm pocket for the 5.5 mm arm",
    "20.5 mm tall in the 20.0 mm bay (0.5 mm intentional preload against the top plate)",
    "Bore span 29.787 mm, 5.2 mm AF bores, 15.0 mm tall",
    "5.2 mm AF hex bore",
    "Plate nose slots into a 3.05 mm groove (2 mm engagement, 2 mm top lip)",
    "Broad R11.5 wear crown. M3 holes 3.3 mm, counterbores 6.2 mm, 1.5 mm floor",
    "Lower-profile alternative to the tall skid. M3 slots 3.3 mm, counterbores 5.9 mm",
    "19.2 mm tall (vs 31.2), 10.7 mm above the top plate",
    "Press fit in the 21.958 × 11.650 mm window, 0.12 mm/side interference",
    "Mirror image of part 11, same fit",
    "Stack heights in the 20.0 mm rear bay: aft = cage boss 5.5 + sleeve 8.0 + antenna mount 6.0 = 19.5 mm; mid-rear = cage boss 4.5 + capacitor mount 15.0 = 19.5 mm.",
    "Download all STL (17.8 MB)",
    "Download all STEP (3.2 MB)",
  ];
  for (const text of requiredPrints) {
    if (!prints.includes(text) && !markdown.includes(text)) {
      throw new Error(`Apex Evo HOWTO printed parts are missing: ${text}`);
    }
  }
  const missingFigures = Object.keys(APEX_PRINTED_FIGURES).filter((file) => !usedFigures.has(file));
  if (missingFigures.length) {
    throw new Error(`Apex Evo HOWTO figures were not used: ${missingFigures.join(", ")}`);
  }
  const missingThumbs = [...APEX_PRINTED_PART_THUMBS].filter((file) => !usedThumbs.has(file));
  if (missingThumbs.length) {
    throw new Error(`Apex Evo HOWTO part thumbnails were not used: ${missingThumbs.join(", ")}`);
  }
  for (const slug of APEX_PRINTED_PART_SLUGS) {
    for (const ext of ["stl", "step"] as const) {
      const href = `${APEX_PRINTED_PARTS_DIR}/${ext}/${slug}.${ext}`;
      if (!prints.includes(`href="${href}"`) || !prints.includes(`download="${slug}.${ext}"`)) {
        throw new Error(`Apex Evo HOWTO is missing the ${slug}.${ext} download`);
      }
    }
  }
  for (const zip of ["apex-evo-printed-parts-stl.zip", "apex-evo-printed-parts-step.zip"]) {
    const href = `${APEX_PRINTED_PARTS_DIR}/${zip}`;
    if (!prints.includes(`href="${href}"`) || !prints.includes(`download="${zip}"`) || !prints.includes("howto-download")) {
      throw new Error(`Apex Evo HOWTO is missing the ${zip} download`);
    }
  }
  const publicRoot = path.join(process.cwd(), "public");
  const requiredFiles = [
    APEX_EVO_FRAME_VIDEO.src,
    APEX_EVO_FRAME_VIDEO.poster,
    APEX_EVO_PRINTED_PARTS_VIDEO.src,
    APEX_EVO_PRINTED_PARTS_VIDEO.poster,
    ...Object.keys(APEX_PRINTED_FIGURES).map((file) => `${APEX_PRINTED_PARTS_DIR}/images/${file}`),
    ...APEX_PRINTED_PART_SLUGS.flatMap((slug) => [
      `${APEX_PRINTED_PARTS_DIR}/images/${slug}.png`,
      `${APEX_PRINTED_PARTS_DIR}/stl/${slug}.stl`,
      `${APEX_PRINTED_PARTS_DIR}/step/${slug}.step`,
    ]),
    `${APEX_PRINTED_PARTS_DIR}/apex-evo-printed-parts-stl.zip`,
    `${APEX_PRINTED_PARTS_DIR}/apex-evo-printed-parts-step.zip`,
  ];
  for (const href of requiredFiles) {
    if (!existsSync(path.join(publicRoot, href))) {
      throw new Error(`Apex Evo HOWTO asset is missing: ${href}`);
    }
  }
  const bom = doc.sections[1]?.html ?? "";
  const required = [
    "16 part types, 66 components",
    "Top plate, 2 mm",
    "Upper main plate, 2.5 mm",
    "Lower main plate, 3 mm",
    "Arm, 5.5 mm",
    "Arms keystone, 5 mm",
    "Camera plate, 5 mm",
    "M3 × 20 mm standoff",
    "M3 × 28 mm standoff",
    "Load-spreading cone washer",
    "M3 press-fit nut",
    "M3 flat hex nut",
    "M3 custom shoulder bolt",
    "M3 × 8 mm socket cap screw",
    "M3 × 12 mm countersunk stack screw",
    "M3 × 8 mm button-head screw",
    "M3 × 6 mm button-head screw",
    "Anodized 7075-T6 aluminum",
    "18-8 stainless steel",
    "304 stainless steel",
  ];
  for (const text of required) {
    if (!bom.includes(text) && !markdown.includes(text)) {
      throw new Error(`Apex Evo HOWTO BOM is missing: ${text}`);
    }
  }
  if (/nylon-insert lock nut|M3 × 10 mm countersunk screw/i.test(markdown)) {
    throw new Error("Apex Evo HOWTO BOM must list the flat hex nut and 12 mm countersunk stack screw");
  }
  const qtyCells = [...bom.matchAll(/<td[^>]*>\s*(\d+)\s*<\/td>/g)].map((match) => Number(match[1]));
  if (qtyCells.length !== 16 || qtyCells.reduce((sum, qty) => sum + qty, 0) !== 66) {
    throw new Error("Apex Evo HOWTO BOM quantities must list 16 part types totaling 66");
  }
  if (/does not pick a thickness|2\.0 mm/i.test(markdown)) {
    throw new Error("Apex Evo HOWTO must list the approved main plate thicknesses");
  }
  if (/Sources disagree|does not pick a material/i.test(markdown)) {
    throw new Error("Apex Evo HOWTO must list the approved camera, standoff, and cone-washer materials");
  }
  if (/sologood|grabcad\.com|cliff|pearson|crpearson|github\.com\/.+Apex-Evo|\.dxf|fusion\s*360/i.test(markdown)) {
    throw new Error("Apex Evo HOWTO must stay on the public name and approved sources");
  }
  const downloadButtons = [
    ...prints.matchAll(/<p>(<a class="howto-download"[\s\S]*?<\/a>)<\/p>/g),
  ];
  const printsSection = doc.sections[0];
  if (printsSection) {
    let html = prints;
    if (downloadButtons.length === 2) {
      html = html.replace(
        /<p>(<a class="howto-download"[\s\S]*?<\/a>)<\/p>\s*<p>(<a class="howto-download"[\s\S]*?<\/a>)<\/p>/,
        '<p class="howto-downloads">$1 $2</p>',
      );
    }
    printsSection.html = html.replace(
      /(<a href="[^"]+\.stl" download="[^"]+">STL<\/a>) · (<a href="[^"]+\.step" download="[^"]+">STEP<\/a>)/g,
      '<span class="howto-part-files">$1 · $2</span>',
    );
  }
  return doc;
}
