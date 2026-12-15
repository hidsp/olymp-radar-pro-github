import { Radar } from 'lucide-react';
import type { Page } from './Header';

interface Props {
  onNavigate: (page: Page) => void;
}

export function Footer({ onNavigate }: Props) {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="logo-mark" aria-hidden="true" style={{ width: 28, height: 28, borderRadius: 4 }}>
            <Radar size={15} />
          </span>
          <span>Навигатор по олимпиадным материалам</span>
        </div>
        <div className="footer-links">
          <a
            href="#/catalog"
            onClick={(event) => {
              event.preventDefault();
              onNavigate('catalog');
            }}
          >
            Каталог
          </a>
          <a
            href="#/plan"
            onClick={(event) => {
              event.preventDefault();
              onNavigate('plan');
            }}
          >
            Маршрут подготовки
          </a>
          <a
            href="#/about"
            onClick={(event) => {
              event.preventDefault();
              onNavigate('about');
            }}
          >
            О проекте
          </a>
        </div>
        <span>© {new Date().getFullYear()} · подборка без регистрации</span>
      </div>
    </footer>
  );
}
