import {useLibrary} from '../lib/downloads';
import { ExternalLink, Star } from 'lucide-react';
import type { Material } from '../types';
import { ACCESS_BY_ID, FORMAT_BY_ID, LEVEL_BY_ID } from '../data/taxonomy';
import { isActiveOlympiad } from '../data/catalog';
import { hostOf } from '../lib/format';

interface Props {
  material: Material;
  tracked: boolean;
  onOpen: (id: string) => void;
  onToggleTrack: (id: string) => void;
}

export function MaterialCard({ material, tracked, onOpen, onToggleTrack }: Props) {
  const offline=useLibrary().some(f=>f.id===material.id&&f.url===material.url);
  const format = FORMAT_BY_ID[material.formats[0]];
  const level = LEVEL_BY_ID[material.level];
  const access = ACCESS_BY_ID[material.access ?? 'free'];
  // Бейдж «идёт отбор» считает ту же функцию, что и раздел «Идут сейчас» на главной.
  const isActive = isActiveOlympiad(material);
  const isTop = material.rating != null && material.rating >= 9.3;
  const metaClass = access.id === 'free' ? 'meta-free' : access.id === 'selective' ? 'meta-choice' : 'meta-mixed';

  return (
    <article className="material-card">
      <div className="card-badges">
        <span className="badge accent">{format?.short ?? 'Материал'}</span>
        <span className="badge plain">{level.short}</span>
        {isActive && <span className="badge mint">идёт отбор</span>}
        {material.scope === 'world' && <span className="badge plain">мир</span>}
      </div>

      <button type="button" className="card-title" onClick={() => onOpen(material.id)}>
        {material.title}
      </button>
      <p className="card-org">
        {material.org} · {hostOf(material.url)}
      </p>
      <p className="card-desc">{material.desc}</p>

      <div className="card-tags">
<span>{offline?"Офлайн":material.download?"Можно скачать":"Нужна сеть"}</span>
        {material.tags.slice(0, 3).map((tag) => (
          <span key={tag}>{tag}</span>
        ))}
      </div>

      <div className="card-foot">
        <span className={`card-meta ${metaClass}`} title={access.hint}>
          {access.label}
          {isTop && (
            <>
              {' '}
              · <Star size={11} fill="currentColor" aria-hidden /> топ {material.rating!.toFixed(1)}
            </>
          )}
        </span>
        <div className="card-actions">
          <button
            type="button"
            className={`card-act ${tracked ? 'active' : ''}`}
            aria-label={tracked ? `Убрать из трека: ${material.title}` : `Добавить в трек: ${material.title}`}
            aria-pressed={tracked}
            onClick={() => onToggleTrack(material.id)}
          >
            {tracked ? 'В треке' : 'В трек'}
          </button>
          <a className="card-act" href={material.url} target="_blank" rel="noopener noreferrer" aria-label={`Открыть источник: ${material.title}`}>
            На сайт
            <ExternalLink size={13} aria-hidden />
          </a>
        </div>
      </div>
    </article>
  );
}
