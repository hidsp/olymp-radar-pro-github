import { CATALOG } from '../data/catalog';
import type { Material } from '../types';
export function Connections({ material, open }: { material: Material; open: (m: Material) => void }) {
  const nodes = CATALOG.filter((m) => m.subject === material.subject && m.id !== material.id)
    .map((m) => ({
      m,
      score:
        m.tags.filter((t) => material.tags.includes(t)).length * 3 +
        Number(m.level === material.level) +
        Number(m.formats.some((f) => material.formats.includes(f))),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
  if (!nodes.length) return null;
  return (
    <details className="network">
      <summary>Связанные материалы</summary>
      <p>Порядок учитывает общие темы, уровень и формат.</p>
      <div>
        {nodes.map(({ m }) => (
          <button key={m.id} onClick={() => open(m)}>
            {m.title}
          </button>
        ))}
      </div>
    </details>
  );
}
