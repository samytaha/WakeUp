// Simplified flag artwork as inline SVG (emoji flags don't render on Windows).
import { useId } from 'react';
import type { FlagCode, Tag } from '../../shared/types';

function star(cx: number, cy: number, r: number, points = 5, inner = 0.4, rot = -90): string {
  const out: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const rad = ((rot + (i * 180) / points) * Math.PI) / 180;
    const rr = i % 2 ? r * inner : r;
    out.push(`${(cx + rr * Math.cos(rad)).toFixed(2)},${(cy + rr * Math.sin(rad)).toFixed(2)}`);
  }
  return out.join(' ');
}

function Trigram({ x, y, rot }: { x: number; y: number; rot: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`} fill="#000">
      {[-1.1, 0, 1.1].map((dy) => (
        <rect key={dy} x={-2} y={dy - 0.35} width={4} height={0.7} />
      ))}
    </g>
  );
}

function UnionJack({ uid }: { uid: string }) {
  return (
    <>
      <clipPath id={uid}>
        <rect width="15" height="10" />
      </clipPath>
      <g clipPath={`url(#${uid})`}>
        <path d="M0 0 L15 10 M15 0 L0 10" stroke="#fff" strokeWidth="2" />
        <path d="M0 0 L15 10 M15 0 L0 10" stroke="#c8102e" strokeWidth="0.7" />
        <path d="M7.5 0 V10 M0 5 H15" stroke="#fff" strokeWidth="3.3" />
        <path d="M7.5 0 V10 M0 5 H15" stroke="#c8102e" strokeWidth="2" />
      </g>
    </>
  );
}

function FlagArt({ code, uid }: { code: FlagCode; uid: string }) {
  switch (code) {
    case 'JP':
      return (
        <>
          <rect width="30" height="20" fill="#fff" />
          <circle cx="15" cy="10" r="6" fill="#bc002d" />
        </>
      );
    case 'KR':
      return (
        <>
          <rect width="30" height="20" fill="#fff" />
          <circle cx="15" cy="10" r="5" fill="#0047a0" />
          <path d="M10 10 A5 5 0 0 1 20 10 A2.5 2.5 0 0 1 15 10 A2.5 2.5 0 0 0 10 10 Z" fill="#cd2e3a" />
          <Trigram x={6} y={4.5} rot={-56} />
          <Trigram x={24} y={15.5} rot={-56} />
          <Trigram x={24} y={4.5} rot={56} />
          <Trigram x={6} y={15.5} rot={56} />
        </>
      );
    case 'CN':
      return (
        <>
          <rect width="30" height="20" fill="#de2910" />
          <polygon points={star(5, 5, 3)} fill="#ffde00" />
          {[
            [10, 2],
            [12, 4],
            [12, 7],
            [10, 9],
          ].map(([x, y]) => (
            <polygon key={`${x}${y}`} points={star(x, y, 1)} fill="#ffde00" />
          ))}
        </>
      );
    case 'HK':
      return (
        <>
          <rect width="30" height="20" fill="#de2910" />
          {[0, 1, 2, 3, 4].map((i) => (
            <ellipse key={i} cx="15" cy="6.6" rx="1.7" ry="3.3" fill="#fff" transform={`rotate(${i * 72 + 18} 15 10)`} />
          ))}
          <circle cx="15" cy="10" r="0.8" fill="#de2910" />
        </>
      );
    case 'TW':
      return (
        <>
          <rect width="30" height="20" fill="#fe0000" />
          <rect width="15" height="10" fill="#000095" />
          <polygon points={star(7.5, 5, 3.75, 12, 0.6)} fill="#fff" />
          <circle cx="7.5" cy="5" r="2.1" fill="#000095" />
          <circle cx="7.5" cy="5" r="1.75" fill="#fff" />
        </>
      );
    case 'SG':
      return (
        <>
          <rect width="30" height="20" fill="#fff" />
          <rect width="30" height="10" fill="#ef3340" />
          <circle cx="6" cy="5" r="3.3" fill="#fff" />
          <circle cx="7.3" cy="5" r="3.2" fill="#ef3340" />
          {[0, 1, 2, 3, 4].map((i) => {
            const a = ((-90 + i * 72) * Math.PI) / 180;
            return <polygon key={i} points={star(10.6 + 1.7 * Math.cos(a), 5 + 1.7 * Math.sin(a), 0.65)} fill="#fff" />;
          })}
        </>
      );
    case 'AU':
      return (
        <>
          <rect width="30" height="20" fill="#012169" />
          <UnionJack uid={uid} />
          <polygon points={star(7.5, 15, 2.6, 7, 0.45)} fill="#fff" />
          <polygon points={star(22.5, 16.5, 1.2, 7, 0.45)} fill="#fff" />
          <polygon points={star(18.5, 9, 1.1, 7, 0.45)} fill="#fff" />
          <polygon points={star(22.5, 3.8, 1.1, 7, 0.45)} fill="#fff" />
          <polygon points={star(26, 8, 1.1, 7, 0.45)} fill="#fff" />
          <polygon points={star(24.3, 11.3, 0.6)} fill="#fff" />
        </>
      );
    case 'IN':
      return (
        <>
          <rect width="30" height="20" fill="#fff" />
          <rect width="30" height="6.67" fill="#ff9933" />
          <rect y="13.33" width="30" height="6.67" fill="#138808" />
          <circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" strokeWidth="0.55" />
          {Array.from({ length: 12 }, (_, i) => (
            <line key={i} x1="15" y1="7.6" x2="15" y2="12.4" stroke="#000080" strokeWidth="0.2" transform={`rotate(${i * 15} 15 10)`} />
          ))}
          <circle cx="15" cy="10" r="0.6" fill="#000080" />
        </>
      );
    case 'NZ':
      return (
        <>
          <rect width="30" height="20" fill="#012169" />
          <UnionJack uid={uid} />
          {[
            [22.5, 16, 1.5],
            [19.6, 9, 1.3],
            [22.5, 4.2, 1.3],
            [25.6, 7.8, 1.15],
          ].map(([x, y, r]) => (
            <polygon key={`${x}${y}`} points={star(x, y, r)} fill="#c8102e" stroke="#fff" strokeWidth="0.4" />
          ))}
        </>
      );
    case 'MY': {
      const h = 20 / 14;
      return (
        <>
          <rect width="30" height="20" fill="#fff" />
          {Array.from({ length: 7 }, (_, i) => (
            <rect key={i} y={i * 2 * h} width="30" height={h} fill="#cc0001" />
          ))}
          <rect width="15" height={8 * h} fill="#010066" />
          <circle cx="5.6" cy="5.7" r="3.9" fill="#fc0" />
          <circle cx="6.7" cy="5.7" r="3.3" fill="#010066" />
          <polygon points={star(11, 5.7, 2.6, 14, 0.45)} fill="#fc0" />
        </>
      );
    }
    case 'ID':
      return (
        <>
          <rect width="30" height="20" fill="#fff" />
          <rect width="30" height="10" fill="#ce1126" />
        </>
      );
    case 'TH':
      return (
        <>
          <rect width="30" height="20" fill="#a51931" />
          <rect y="3.33" width="30" height="13.34" fill="#f4f5f8" />
          <rect y="6.67" width="30" height="6.66" fill="#2d2a4a" />
        </>
      );
    case 'ASIA':
      return (
        <>
          <rect width="30" height="20" fill="#16324f" />
          <g fill="none" stroke="#7dd3fc" strokeWidth="0.9">
            <circle cx="15" cy="10" r="7" />
            <ellipse cx="15" cy="10" rx="3.2" ry="7" />
            <path d="M8 10 H22 M9.2 6.3 H20.8 M9.2 13.7 H20.8" />
          </g>
        </>
      );
  }
}

export function Flag({ tag, size = 20 }: { tag: Tag | undefined; size?: number }) {
  const uid = useId().replace(/:/g, '');
  const h = Math.round((size * 2) / 3);
  if (tag?.flag) {
    return (
      <svg className="flag" width={size} height={h} viewBox="0 0 30 20" role="img" aria-label={tag.label}>
        <FlagArt code={tag.flag} uid={`f${uid}`} />
      </svg>
    );
  }
  if (tag?.emoji) {
    return (
      <span className="flag flag-emoji" style={{ width: size, height: h, fontSize: h * 0.95 }} aria-label={tag.label}>
        {tag.emoji}
      </span>
    );
  }
  const code = (tag?.code || tag?.label || '?').slice(0, 3).toUpperCase();
  return (
    <span className="flag flag-code" style={{ width: size, height: h, background: tag?.color ?? '#475569', fontSize: Math.max(7, h * 0.5) }} aria-label={tag?.label}>
      {code}
    </span>
  );
}

export function TagLabel({ tag, size = 18 }: { tag: Tag | undefined; size?: number }) {
  return (
    <span className="tag-label">
      <Flag tag={tag} size={size} />
      <span>{tag?.label ?? 'Untagged'}</span>
    </span>
  );
}
