import { Radar as RadarIcon } from 'lucide-react';
import { META } from '../data/catalog';
import { plural } from '../lib/format';

const DOTS = [
  { left: 28, top: 22, tone: 'mint', delay: '0s' },
  { left: 66, top: 15, tone: '', delay: '0.7s' },
  { left: 79, top: 38, tone: 'amber', delay: '1.4s' },
  { left: 72, top: 66, tone: 'mint', delay: '2.1s' },
  { left: 45, top: 79, tone: '', delay: '0.4s' },
  { left: 21, top: 61, tone: 'amber', delay: '1.1s' },
  { left: 32, top: 42, tone: '', delay: '1.8s' },
  { left: 57, top: 31, tone: 'mint', delay: '2.5s' },
];

export function Radar() {
  return (
    <div className="radar-wrap" aria-hidden="true">
      <div className="radar">
        <span className="radar-axis h" />
        <span className="radar-axis v" />
        <span className="radar-sweep" />
        {DOTS.map((dot, index) => (
          <span
            key={index}
            className={`radar-dot ${dot.tone}`}
            style={{ left: `${dot.left}%`, top: `${dot.top}%`, animationDelay: dot.delay }}
          />
        ))}
        <span className="radar-center">
          <RadarIcon size={30} strokeWidth={2} />
        </span>
      </div>
      <div className="radar-label">
        <span className="pulse-dot" />
        {META.total} {plural(META.total, 'материал', 'материала', 'материалов')} в базе
      </div>
    </div>
  );
}
