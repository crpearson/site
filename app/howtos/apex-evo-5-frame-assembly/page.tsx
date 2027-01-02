import { readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { Panel } from "@/components/Panel";
import {
  APEX_EVO_FRAME_COPY,
  APEX_EVO_FRAME_SLUG,
  APEX_EVO_FRAME_VIDEO,
  APEX_EVO_PRINTED_PARTS_VIDEO,
  parseApexEvoFrameHowto,
} from "@/lib/howto";

export const metadata: Metadata = {
  title: APEX_EVO_FRAME_COPY.title,
  description: APEX_EVO_FRAME_COPY.summary,
};

const VIDEOS = [APEX_EVO_FRAME_VIDEO, APEX_EVO_PRINTED_PARTS_VIDEO] as const;

export default function ApexEvoFrameHowtoPage() {
  const markdown = readFileSync(
    path.join(process.cwd(), "content/howtos", `${APEX_EVO_FRAME_SLUG}.md`),
    "utf8",
  );
  const doc = parseApexEvoFrameHowto(markdown);

  return (
    <div className="howto">
      <header className="page-head">
        <p className="pointer">
          <Link href="/howtos/">HOWTOs</Link>
        </p>
        <p className="eyebrow">Video</p>
        <h1 id={doc.titleId} className="h1">
          {doc.title}
        </h1>
        <p className="howto-lead">{APEX_EVO_FRAME_COPY.intro}</p>
      </header>
      {VIDEOS.map((video) => (
        <div className="howto-video" key={video.src}>
          <h2 className="howto-video-title">{video.label}</h2>
          <video
            controls
            playsInline
            preload="metadata"
            poster={video.poster}
            width={video.width}
            height={video.height}
            aria-label={video.label}
          >
            <source src={video.src} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        </div>
      ))}
      <div className="howto-note">
        <p>{APEX_EVO_FRAME_COPY.note}</p>
        <p>{APEX_EVO_FRAME_COPY.music}</p>
      </div>
      <div className="howto-sections">
        {doc.sections.map((section) => (
          <Panel
            key={section.id}
            title={section.title}
            titleId={section.id}
            accent="copper"
            className={section.title === "Bill of materials" ? "howto-bom" : "howto-prints"}
          >
            <div className="md-body" dangerouslySetInnerHTML={{ __html: section.html }} />
          </Panel>
        ))}
      </div>
    </div>
  );
}
