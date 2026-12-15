import { Bookmark, Menu, Moon, Radar, Sun, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CATALOG, META } from '../data/catalog';
import type { ThemeMode } from '../types';

export type Page = 'home' | 'catalog' | 'track' | 'plan' | 'about';

const NAV: { id: Page; label: string }[] = [
  { id: 'home', label: 'Главная' },
  { id: 'catalog', label: 'Каталог' },
  { id: 'plan', label: 'Маршрут' },
  { id: 'track', label: 'Мой трек' },
  { id: 'about', label: 'О проекте' },
];

const CHECKED_AT = META.checkedAt.split('-').reverse().join('.');

interface Props {
  page: Page;
  theme: ThemeMode;
  trackCount: number;
  onNavigate: (page: Page) => void;
  onToggleTheme: () => void;
}

export function Header({ page, theme, trackCount, onNavigate, onToggleTheme }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const go = (next: Page) => {
    setMenuOpen(false);
    onNavigate(next);
  };

  // Мобильное меню закрывается по Escape и по клику вне него, фокус возвращается на кнопку.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [menuOpen]);

  return (
    <>
      <div className="masthead">
        <div className="container masthead-inner">
          <span className="masthead-brand">OlympRadar Pro</span>
          <span className="masthead-item">Бесплатно</span>
          <span className="masthead-item">Из РФ без VPN</span>
          <span className="masthead-item">Без регистрации</span>
          <span className="masthead-right">
            {CATALOG.length} материалов · проверено {CHECKED_AT}
          </span>
        </div>
      </div>

      <header className="site-header">
        <div className="container header-inner">
          <a
            href="#/"
            className="logo"
            onClick={(event) => {
              event.preventDefault();
              go('home');
            }}
          >
            <span className="logo-mark" aria-hidden="true">
              <Radar size={19} strokeWidth={2.2} />
            </span>
            <span>
              OlympRadar
              <small>олимпиадный навигатор</small>
            </span>
          </a>

          <nav className="main-nav" aria-label="Основная навигация">
            {NAV.map((item) => (
              <a
                key={item.id}
                href={`#/${item.id === 'home' ? '' : item.id}`}
                className="nav-link"
                aria-current={page === item.id ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  go(item.id);
                }}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="header-actions">
            <a
              href="#/track"
              className="icon-btn track-pill"
              aria-label={`Мой трек, материалов: ${trackCount}`}
              onClick={(event) => {
                event.preventDefault();
                go('track');
              }}
            >
              <Bookmark size={18} />
              {trackCount > 0 && <span className="count">{trackCount}</span>}
            </a>
            <button
              type="button"
              className="icon-btn"
              aria-label={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
              onClick={onToggleTheme}
            >
              <span className="theme-icon" aria-hidden="true">
                <Moon size={18} className="theme-icon-moon" />
                <Sun size={18} className="theme-icon-sun" />
              </span>
            </button>
            <button
              type="button"
              className="icon-btn menu-btn"
              ref={buttonRef}
              aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className="mobile-nav" id="mobile-nav" ref={menuRef} aria-label="Мобильная навигация">
            {NAV.map((item) => (
              <a
                key={item.id}
                href={`#/${item.id === 'home' ? '' : item.id}`}
                className="nav-link"
                aria-current={page === item.id ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  go(item.id);
                }}
              >
                {item.label}
              </a>
            ))}
          </nav>
        )}
      </header>
    </>
  );
}
