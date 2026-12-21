import { BUILTIN_TAGS } from '../../shared/defaults';
import { fmtTime, fmtZoneTime } from '../lib/format';
import { Flag } from './Flag';

const CLOCKS = ['jp', 'hk', 'sg', 'in', 'au'].map((id) => BUILTIN_TAGS.find((t) => t.id === id)!);
const SHORT: Record<string, string> = { jp: 'TYO', hk: 'HKG', sg: 'SGP', in: 'MUM', au: 'SYD' };

/** Compact desk clocks for the key Asian centres plus local time. */
export function MarketClocks({ now }: { now: number }) {
  return (
    <div className="clocks">
      {CLOCKS.map((t) => (
        <span key={t.id} className="clock" title={`${t.label} (${t.timezone})${t.id === 'hk' ? ' – also Shanghai, Taipei, Singapore' : ''}`}>
          <Flag tag={t} size={14} />
          <span className="clock-city">{SHORT[t.id]}</span>
          <span className="clock-time">{fmtZoneTime(now, t.timezone!)}</span>
        </span>
      ))}
      <span className="clock local" title="Your local time">
        <span className="clock-city">LOCAL</span>
        <span className="clock-time">{fmtTime(now)}</span>
      </span>
    </div>
  );
}
