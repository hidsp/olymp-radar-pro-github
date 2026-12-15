import { useState } from 'react';
export function Graph() {
  const [geometry, setGeometry] = useState(false);
  const [x, setX] = useState(40);
  const y = (q: number) => 168 - (80 * q - q * q - 100) * 0.092;
  const a = x * 3 + 30,
    b = 150,
    area = (a * b) / 2;
  return (
    <details className="lab">
      <summary>Графики и геометрия</summary>
      <div className="study-tools">
        <button className="chip" aria-pressed={!geometry} onClick={() => setGeometry(false)}>
          Прибыль
        </button>
        <button className="chip" aria-pressed={geometry} onClick={() => setGeometry(true)}>
          Прямоугольный треугольник
        </button>
      </div>
      <svg
        role="img"
        aria-label={geometry ? 'Треугольник с изменяемым катетом' : 'График прибыли монополиста'}
        viewBox="0 0 360 208"
      >
        <path d="M20 10V188H350" fill="none" stroke="var(--line-strong)" />
        {geometry ? (
          <>
            <path
              d={'M30 180V30L' + (30 + a) + ' 180Z'}
              fill="var(--accent-soft)"
              stroke="var(--accent)"
              strokeWidth="2"
            />
            <path d="M30 167H43V180" stroke="currentColor" fill="none" />
            <text x="30" y="199" fill="currentColor">
              a = {a}
            </text>
            <text x="46" y="82" fill="currentColor">
              b = 150
            </text>
          </>
        ) : (
          <>
            <path d="M20 168H350" stroke="var(--line-strong)" />
            <polyline
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
              points={Array.from({ length: 81 }, (_, i) => [20 + 4 * i, y(i)].join(',')).join(' ')}
            />
            <path d={'M' + (20 + 4 * x) + ' 188V' + y(x)} stroke="currentColor" strokeDasharray="3 4" />
            <circle cx={20 + 4 * x} cy={y(x)} r="5" fill="var(--accent)" />
            <text x="24" y="20" fill="currentColor">
              π
            </text>
            <text x="340" y="203" fill="currentColor">
              Q
            </text>
          </>
        )}
      </svg>
      <label>
        {geometry ? 'Длина катета a' : 'Выпуск Q'} = {geometry ? a : x}
        <input type="range" min="0" max="80" value={x} onChange={(e) => setX(Number(e.target.value))} />
      </label>
      <p>
        {geometry
          ? 'Площадь = ab / 2 = ' + area + ' · Гипотенуза ≈ ' + Math.hypot(a, b).toFixed(2)
          : 'Прибыль = 80Q − Q² − 100 = ' + (80 * x - x * x - 100)}
      </p>
    </details>
  );
}
