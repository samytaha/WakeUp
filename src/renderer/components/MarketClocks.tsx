import { BUILTIN_TAGS } from '../../shared/defaults';
import { zonedParts } from '../../shared/schedule';
import { fmtTime, fmtZoneTime } from '../lib/format';
import { Flag } from './Flag';

/** East → west. Markets sharing a clock are noted in the tooltip rather than repeated. */
const CLOCKS: { id: string; code: string; also?: string }[] = [
  { id: 'nz', code: 'AKL' },
  { id: 'au', code: 'SYD' },
  { id: 'jp', code: 'TYO', also: 'Seoul' },
  { id: 'hk', code: 'HKG', also: 'Shanghai, Taipei' },
  { id: 'sg', code: 'SGP' },
  { id: 'my', code: 'KUL' },
  { id: 'th', code: 'BKK' },
  { id: 'id', code: 'JKT' },
  { id: 'in', code: 'MUM' },
];

/** Calendar-day difference between a zone and local time (e.g. Auckland is often "+1"). */
function dayOffset(now: number, tz: string): number {
  const p = zonedParts(now, tz);
  const l = new Date(now);
  return Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(l.getFullYear(), l.getMonth(), l.getDate())) / 86_400_000);
}

export function MarketClocks({ now }: { now: number }) {
  return (
    <div className="clockbar" aria-label="Market clocks">
      {CLOCKS.map(({ id, code, also }) => {
        const tag = BUILTIN_TAGS.find((t) => t.id === id)!;
        const off = dayOffset(now, tag.timezone!);
        return (
          <span key={id} className="clock" title={`${tag.label} – ${tag.timezone}${also ? ` (same time as ${also})` : ''}`}>
            <Flag tag={tag} size={15} />
            <span className="clock-city">{code}</span>
            <span className="clock-time">{fmtZoneTime(now, tag.timezone!)}</span>
            {off !== 0 && <sup className="clock-day">{off > 0 ? `+${off}` : off}</sup>}
          </span>
        );
      })}
      <span className="clock local" title="Your local time">
        <span className="clock-city">LOCAL</span>
        <span className="clock-time">{fmtTime(now)}</span>
      </span>
    </div>
  );
}
