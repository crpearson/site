import Link from "next/link";
import { IrFigure } from "@/components/IrFigure";
import { Sparkline } from "@/components/Sparkline";
import { StatusChip } from "@/components/StatusChip";
import { callChipText, chipTone, goNewText, statusChip, watchRecheckText } from "@/lib/lamp";
import { vacationFrom, type SlotTile } from "@/lib/fleet";
import { packPath, slotPath } from "@/lib/pack-url";

export function PackTile({ slot }: { slot: SlotTile }) {
  if (slot.empty || !slot.uid) {
    const moved = vacationFrom(slot.label);
    if (moved) {
      return (
        <Link href={packPath(moved.uid)} className="tile is-vacated">
          <span className="tile-label font-mono text-sm">{slot.label}</span>
          <span className="vacated-note">Vacated: moved to {moved.to}</span>
        </Link>
      );
    }
    return (
      <Link href={slotPath(slot.label)} className="tile is-empty">
        <span className="tile-label font-mono text-sm">{slot.label}</span>
        <span className="vacated-note">empty</span>
      </Link>
    );
  }

  const chip = slot.status ? statusChip(slot.status, slot.chargeMode) : null;
  return (
    <Link href={packPath(slot.uid)} className="tile" data-tone={chip ? chipTone(chip) : "pool"}>
      <span className="tile-head">
        <span className="tile-label font-mono text-sm">{slot.label}</span>
        {slot.status ? <StatusChip status={slot.status} chargeMode={slot.chargeMode} /> : null}
      </span>
      {slot.badge ? <span className="badge">{slot.badge}</span> : null}
      <Sparkline
        values={slot.avgSeries}
        color={slot.color}
        service={slot.service}
        logged={slot.logged}
        rest={slot.rest}
        provisional={slot.provisional}
      />
      {slot.status ? (
        <span className="tile-call" title={callChipText(slot.status)}>
          {callChipText(slot.status)}
        </span>
      ) : null}
      {slot.status && watchRecheckText(slot.status, slot.reason ?? "") ? (
        <span className="note">{watchRecheckText(slot.status, slot.reason ?? "")}</span>
      ) : null}
      {slot.status && goNewText(slot.status) ? <span className="note">{goNewText(slot.status)}</span> : null}
      <span className="note">
        <span>{slot.latestSession ? slot.latestSession.slice(5) : "—"}</span>
        {slot.sr == null ? null : (
          <span className="num">
            · pack IR <IrFigure value={slot.sr} provisional={slot.provisional} unit />
          </span>
        )}
        {slot.lowGap == null ? null : <span className="num">· gap {slot.lowGap} mV</span>}
      </span>
      <span className="tile-metrics">
        <span className="tile-metric">
          <span className="metric-label">IR</span>
          <span className="metric-value">
            {slot.avg == null ? "—" : <IrFigure value={slot.avg} provisional={slot.provisional} unit />}
          </span>
        </span>
        <span className="tile-metric">
          <span className="metric-label">Spread</span>
          <span className="metric-value">
            {slot.spread == null ? "—" : <IrFigure value={slot.spread} provisional={slot.provisional} unit />}
          </span>
        </span>
        <span className="tile-metric">
          <span className="metric-label">Floor</span>
          <span className="metric-value">{slot.floor == null ? "—" : `${slot.floor} mV`}</span>
        </span>
      </span>
    </Link>
  );
}
