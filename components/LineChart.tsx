"use client";

import {
  allChargedNoLog,
  allNa,
  allNotCharged,
  axisNightVisible,
  gapPhrase,
  legendNote,
  lonePointIndices,
  missBridges,
  openEndIndices,
  solidFrom,
  seriesChargedNoLog,
  seriesGap,
  seriesNa,
  seriesNotCharged,
  seriesRest,
  type ChartMode,
} from "@/lib/bridges";
import { ProvisionalMark } from "@/components/ProvisionalMark";
import { formatAxis, formatValue, publicSession } from "@/lib/format";
import { PROVISIONAL_LEGEND, PROVISIONAL_MARK } from "@/lib/ir-validation.mjs";
import type { Band, Category, ChartSeries, Guide, ValueFormat } from "@/lib/types";
import { useId, useMemo, useState } from "react";

function niceStep(span: number, count: number): number {
  const raw = span / Math.max(1, count);
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const nice = n >= 7.5 ? 10 : n >= 3 ? 5 : n >= 1.5 ? 2 : 1;
  return nice * pow;
}

function axisTicks(domain: [number, number]): number[] {
  const [min, max] = domain;
  const step = niceStep(max - min, 4);
  const start = Math.ceil((min - step * 1e-6) / step) * step;
  const ticks: number[] = [];
  for (let i = 0; i < 8; i += 1) {
    const value = start + i * step;
    if (value > max + step * 1e-6) break;
    if (value >= min - step * 1e-6) ticks.push(Number(value.toPrecision(10)));
  }
  return ticks.length >= 2 ? ticks : [min, max];
}

function provisionalAt(item: ChartSeries, index: number, format: ValueFormat): boolean {
  return format === "ir" && Boolean(item.provisional?.[index]) && item.values[index] != null;
}

function latestValueIndex(values: (number | null)[]): number {
  for (let index = values.length - 1; index >= 0; index -= 1) {
    if (values[index] != null) return index;
  }
  return -1;
}

function yPos(value: number, domain: [number, number]): number {
  const span = domain[1] - domain[0] || 1;
  return ((domain[1] - value) / span) * 100;
}

/** Undated session ids render as a dot. They are not dates, so the axis skips them. */
function isDatedTick(label: string): boolean {
  return /\d/.test(label);
}

/**
 * Pick evenly spaced category indexes. minGap is in category slots so neighboring
 * date strings are not drawn on top of each other. The first and last stay.
 * endGap is wider because the last label is pinned to the right edge and extends
 * left over the previous column.
 */
function pickSpaced(indices: number[], max: number, minGap: number, endGap = minGap): number[] {
  if (indices.length === 0) return [];
  const first = indices[0];
  const last = indices[indices.length - 1];
  if (first === last) return [first];
  const span = last - first;
  const room = Math.floor(span / Math.max(1, minGap)) + 1;
  const count = Math.max(2, Math.min(max, room, indices.length));
  const picked: number[] = [];
  for (let step = 0; step < count; step += 1) {
    const target = first + (span * step) / (count - 1);
    let best = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const index of indices) {
      if (picked.includes(index)) continue;
      const tooClose = picked.some((kept) => Math.abs(kept - index) < minGap);
      if (tooClose && index !== last) continue;
      const dist = Math.abs(index - target);
      if (dist < bestDist) {
        bestDist = dist;
        best = index;
      }
    }
    if (best >= 0) picked.push(best);
  }
  if (!picked.includes(last)) picked.push(last);
  picked.sort((a, b) => a - b);
  // Drop an interior tick that still sits on its neighbor, keeping both ends.
  const spaced: number[] = [];
  for (const index of picked) {
    const prev = spaced[spaced.length - 1];
    if (prev == null || index - prev >= minGap || index === last) {
      if (prev != null && index - prev < minGap && spaced.length > 1) spaced.pop();
      spaced.push(index);
    }
  }
  while (spaced.length >= 3 && last - spaced[spaced.length - 2] < endGap) {
    spaced.splice(spaced.length - 2, 1);
  }
  return spaced;
}

/** Keep an edge tick inside the axis. A label centered on 0% or 100% is clipped. */
function tickPlacement(y: number, height: number): { top: string; transform: string } {
  const half = 10;
  const px = (y / 100) * height;
  if (px <= half) return { top: "1px", transform: "translateY(0)" };
  if (px >= height - half) return { top: `${height - 1}px`, transform: "translateY(-100%)" };
  return { top: `${y}%`, transform: "translateY(-50%)" };
}

function linePaths(series: ChartSeries, domain: [number, number], mode: ChartMode): string[] {
  const paths: string[] = [];
  let current = "";
  let drawn = -1;
  series.values.forEach((value, index) => {
    if (value == null) return;
    const x = (index + 0.5).toFixed(3);
    const y = yPos(value, domain).toFixed(3);
    if (solidFrom(series, index, mode) === drawn && current) {
      current += `L${x} ${y}`;
    } else {
      if (current) paths.push(current);
      current = `M${x} ${y}`;
    }
    drawn = index;
  });
  if (current) paths.push(current);
  return paths;
}

function bridgePath(series: ChartSeries, domain: [number, number], nightIds: string[], mode: ChartMode): string[] {
  return missBridges(series, nightIds, mode).map((bridge) => {
    const from = series.values[bridge.from];
    const to = series.values[bridge.to];
    if (from == null || to == null) return "";
    const x1 = (bridge.from + 0.5).toFixed(3);
    const y1 = yPos(from, domain).toFixed(3);
    const x2 = (bridge.to + 0.5).toFixed(3);
    const y2 = yPos(to, domain).toFixed(3);
    return `M${x1} ${y1} L${x2} ${y2}`;
  });
}

export function LineChart({
  categories,
  series,
  guides = [],
  bands = [],
  yDomain,
  format,
  unit,
  height = 228,
  ariaLabel,
  mode,
}: {
  categories: Category[];
  series: ChartSeries[];
  guides?: Guide[];
  bands?: Band[];
  yDomain: [number, number];
  format: ValueFormat;
  unit: string;
  height?: number;
  ariaLabel: string;
  mode: ChartMode;
}) {
  const descId = useId();
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [hover, setHover] = useState<number | null>(null);
  const shown = series.filter((item) => !hidden[item.id]);
  const ticks = useMemo(() => axisTicks(yDomain), [yDomain]);
  const n = categories.length;
  const nightIds = categories.map((category) => category.id);
  const note = legendNote(shown, nightIds, mode);
  const missed = allNotCharged(shown, nightIds);
  const noLog = allChargedNoLog(shown, nightIds);
  const naNights = allNa(shown, nightIds);
  const phrase = hover == null ? "" : gapPhrase(shown, nightIds, hover);
  const columnGap =
    hover != null && shown.length > 0 && shown.every((item) => seriesGap(item, hover));
  const endMarks = shown.flatMap((item) =>
    openEndIndices(item, mode).map((index) => ({ id: item.id, color: item.color, index })),
  );
  const showsProvisional =
    format === "ir" &&
    shown.some((item) => item.values.some((value, index) => value != null && item.provisional?.[index]));

  const live =
    hover == null
      ? ""
      : columnGap
        ? `${publicSession(categories[hover].id)}. ${phrase}.`
        : `${categories[hover].label}${categories[hover].partial ? ", partial night" : ""}. ${
            phrase ? `${phrase}. ` : ""
          }${shown
            .map((item) => {
              const value = item.values[hover];
              if (value != null && !seriesGap(item, hover)) {
                const mark = provisionalAt(item, hover, format) ? ` ${PROVISIONAL_MARK}` : "";
                return `${item.label} ${formatValue(format, value)}${mark} ${unit}`;
              }
              if (seriesRest(item, hover)) return `${item.label} Rest pool`;
              if (seriesChargedNoLog(item, hover)) return `${item.label} charged, no log`;
              if (seriesNotCharged(item, hover)) return `${item.label} not charged`;
              if (seriesNa(item, hover)) return `${item.label} N/A`;
              return `${item.label} no value`;
            })
            .join(". ")}`;

  return (
    <div className="chart">
      <div className="legend" role="group" aria-label="Series">
        {series.map((item) => {
          const on = !hidden[item.id];
          const latestIndex = latestValueIndex(item.values);
          const latest = latestIndex < 0 ? null : item.values[latestIndex];
          const latestProvisional = latestIndex >= 0 && provisionalAt(item, latestIndex, format);
          return (
            <button
              key={item.id}
              type="button"
              className={on ? "legend-btn" : "legend-btn is-off"}
              aria-pressed={on}
              onClick={() =>
                setHidden((current) => ({ ...current, [item.id]: !current[item.id] }))
              }
            >
              <span className="swatch" style={{ background: item.color }} aria-hidden="true" />
              <span>{item.label}</span>
              <span className="font-mono text-[var(--muted)]">
                {latest == null ? (
                  "—"
                ) : (
                  <>
                    {formatValue(format, latest)}
                    {latestProvisional ? <ProvisionalMark /> : null} {unit}
                  </>
                )}
              </span>
            </button>
          );
        })}
        {note ? <p className="legend-note">{note}</p> : null}
        {showsProvisional ? (
          <p className="legend-note">
            <span aria-hidden="true">{PROVISIONAL_MARK} </span>
            {PROVISIONAL_LEGEND}
          </p>
        ) : null}
      </div>
      <p id={descId} className="sr-only">
        {ariaLabel} Arrow keys and the night labels move between nights.{" "}
        {mode === "aggregate"
          ? "A solid line joins every recorded reading and runs straight through a night with no reading, including a night under an earlier label. No value is filled in there."
          : "A line joins every recorded reading for this pack, including nights under an earlier label. A faint dotted line joins the real readings on either side of a night this pack was not charged. No value is plotted there. Nothing is drawn before the first reading or after the last."}{" "}
        A pack with only its first reading is a single point. A star on the night label is a partial
        night and is separate: a pack that was charged still has a point.
        {mode === "pack" && missed.length ? ` Not charged: ${missed.join(", ")}.` : ""}
        {mode === "pack" && noLog.length ? ` Charged, no log: ${noLog.join(", ")}.` : ""}
        {naNights.length ? ` N/A: ${naNights.join(", ")}.` : ""}
      </p>
      <div className="sr-only" aria-live="polite">
        {live}
      </div>
      <div className="chart-body">
        <div className="y-axis" style={{ height }}>
          {ticks.map((tick) => {
            const place = tickPlacement(yPos(tick, yDomain), height);
            return (
              <span key={tick} className="y-tick" style={place}>
                {formatAxis(format, tick)} {unit}
              </span>
            );
          })}
        </div>
        <div>
          <div
            className="plot"
            style={{ height }}
            tabIndex={0}
            role="group"
            aria-label={ariaLabel}
            aria-describedby={descId}
            onPointerMove={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const index = Math.floor(((event.clientX - rect.left) / rect.width) * n);
              const next = Math.max(0, Math.min(n - 1, index));
              setHover((current) => (current === next ? current : next));
            }}
            onPointerLeave={() => setHover(null)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") {
                event.preventDefault();
                setHover((current) => (current == null ? 0 : Math.min(n - 1, current + 1)));
              } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                setHover((current) => (current == null ? 0 : Math.max(0, current - 1)));
              } else if (event.key === "Escape") {
                setHover(null);
              }
            }}
          >
            {ticks.map((tick) => (
              <span
                key={`grid-${tick}`}
                className="grid-line"
                style={{ top: `${yPos(tick, yDomain)}%` }}
              />
            ))}
            {bands.map((band) => {
              const from = Math.max(band.from, yDomain[0]);
              const to = Math.min(band.to, yDomain[1]);
              if (to <= from) return null;
              const top = yPos(to, yDomain);
              const bottom = yPos(from, yDomain);
              return (
                <span
                  key={`${band.from}-${band.to}-${band.color}`}
                  className="band"
                  style={{ top: `${top}%`, height: `${bottom - top}%`, background: band.color }}
                />
              );
            })}
            <svg
              className="plot-svg"
              data-chart={ariaLabel}
              viewBox={`0 0 ${n} 100`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {/* pathLength would scale the dash with the segment, so a steep cell looks dotted and a flat one looks solid. */}
              {shown.map((item) =>
                bridgePath(item, yDomain, nightIds, mode).map((d, pathIndex) => (
                  <path
                    key={`${item.id}-bridge-${pathIndex}`}
                    data-series={item.id}
                    data-join="dotted"
                    d={d}
                    fill="none"
                    stroke={item.color}
                    strokeOpacity={0.4}
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    strokeDasharray="1.5 7"
                    vectorEffect="non-scaling-stroke"
                  />
                )),
              )}
              {shown.map((item) =>
                linePaths(item, yDomain, mode).map((d, pathIndex) => (
                  <path
                    key={`${item.id}-${pathIndex}`}
                    data-series={item.id}
                    data-join="solid"
                    d={d}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                )),
              )}
            </svg>
            {guides.map((guide) =>
              guide.y < yDomain[0] || guide.y > yDomain[1] ? null : (
                <span key={guide.label} className="guide" style={{ top: `${yPos(guide.y, yDomain)}%` }}>
                  <span className="guide-line" style={{ borderColor: guide.color }} />
                  <span className="guide-label" style={{ color: guide.color }}>
                    {guide.label}
                  </span>
                </span>
              ),
            )}
            {endMarks.length
              ? categories.map((_, index) => {
                  const marks = endMarks.filter((mark) => mark.index === index);
                  if (marks.length === 0) return null;
                  return marks.map((mark, slot) => {
                    const span = marks.length === 1 ? 0 : Math.min(0.62, marks.length * 0.1);
                    const start = 0.5 - span / 2;
                    const t = marks.length === 1 ? 0.5 : start + (span * slot) / (marks.length - 1);
                    return (
                      <span
                        key={`${mark.id}-${categories[index].id}`}
                        className="miss-ring"
                        style={{
                          left: `${((index + t) / n) * 100}%`,
                          borderColor: mark.color,
                        }}
                      />
                    );
                  });
                })
              : null}
            {hover != null ? (
              <span
                className="crosshair"
                style={{ left: `${((hover + 0.5) / n) * 100}%` }}
              />
            ) : null}
            {shown.map((item) => {
              const lone = new Set(lonePointIndices(item, mode));
              return item.values.map((value, index) => {
                if (value == null || (hover !== index && !lone.has(index))) return null;
                return (
                  <span
                    key={`${item.id}-${categories[index].id}`}
                    className="point"
                    style={{
                      left: `${((index + 0.5) / n) * 100}%`,
                      top: `${yPos(value, yDomain)}%`,
                      background: item.color,
                    }}
                  />
                );
              });
            })}
            {hover != null ? (
              <div
                className="tip"
                role="tooltip"
                style={{
                  left: `${((hover + 0.5) / n) * 100}%`,
                  transform:
                    hover > n / 2 ? "translateX(calc(-100% - 10px))" : "translateX(10px)",
                }}
              >
                <p className="tip-title">
                  {publicSession(categories[hover].id)}
                  {!columnGap && categories[hover].partial ? " · partial" : ""}
                </p>
                {phrase ? <p className="tip-miss">{phrase}</p> : null}
                {columnGap ? null : (
                  <ul>
                    {shown.map((item) => {
                      const value = item.values[hover];
                      const missedNight = seriesNotCharged(item, hover);
                      const noLogNight = seriesChargedNoLog(item, hover);
                      const naNight = seriesNa(item, hover);
                      return (
                        <li key={item.id}>
                          <span className="swatch" style={{ background: item.color }} />
                          <span>{item.label}</span>
                          <span className="font-mono">
                            {value != null && !missedNight && !naNight && !noLogNight ? (
                              <>
                                {formatValue(format, value)}
                                {provisionalAt(item, hover, format) ? <ProvisionalMark /> : null} {unit}
                              </>
                            ) : noLogNight ? (
                              "charged, no log"
                            ) : missedNight ? (
                              "not charged"
                            ) : naNight ? (
                              "N/A"
                            ) : (
                              "—"
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
          <div className="x-axis">
            {(() => {
              const visible = categories.flatMap((item, itemIndex) =>
                axisNightVisible(shown, itemIndex, item.id) && isDatedTick(item.label) ? [itemIndex] : [],
              );
              // Wide charts can take about eight dates. Narrow charts, including the
              // half-width trend cards, keep a sparser subset so the strings do not collide.
              const wide = pickSpaced(visible, 8, 2, 4);
              // The last tick is right-aligned (x-label-end), so it reaches about one label
              // width further left than a centered tick; keep its neighbour seven nights away.
              const narrow = new Set(pickSpaced(wide, 4, 5, 7));
              const shownTicks = new Set(wide);
              const firstShown = wide[0];
              const lastShown = wide[wide.length - 1];
              return categories.map((category, index) => {
                if (!shownTicks.has(index)) return null;
                const columnPhrase = gapPhrase(shown, nightIds, index);
                const columnMissed =
                  shown.length > 0 && shown.every((item) => seriesGap(item, index));
                const title = columnMissed
                  ? columnPhrase
                  : [
                      category.partial ? `${publicSession(category.id)} partial night` : publicSession(category.id),
                      columnPhrase,
                    ]
                      .filter(Boolean)
                      .join(". ");
                const frac = (index + 0.5) / n;
                const place =
                  index === lastShown && frac > 0.88
                    ? " x-label-end"
                    : wide.length === 2 &&
                        index === firstShown &&
                        (lastShown + 0.5) / n > 0.88 &&
                        lastShown - firstShown < 7
                      ? " x-label-before-end"
                    : index === firstShown && frac < 0.08
                      ? " x-label-start"
                      : "";
                const wideOnly = narrow.has(index) ? "" : " x-label-wide-only";
                return (
                  <button
                    key={category.id}
                    type="button"
                    className={`x-label${wideOnly}${place}`}
                    style={{ left: `${frac * 100}%` }}
                    title={title}
                    aria-label={title}
                    onFocus={() => setHover(index)}
                    onClick={() => setHover(index)}
                    onBlur={() => setHover((current) => (current === index ? null : current))}
                  >
                    {category.label}
                    {category.partial ? "*" : ""}
                  </button>
                );
              });
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
