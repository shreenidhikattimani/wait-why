import type { AppView } from '../types/tutor.ts';

interface NavBarProps {
  activeView: AppView;
  dueCount: number;
  onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: Array<{ view: AppView; label: string }> = [
  { view: 'home', label: 'Home' },
  { view: 'chapters', label: 'Chapters' },
  { view: 'library', label: 'Library' },
  { view: 'drills', label: 'Drills' },
  { view: 'progress', label: 'Progress' },
];

export function NavBar({ activeView, dueCount, onNavigate }: NavBarProps) {
  const effectiveActive: AppView =
    activeView === 'chapter' ? 'chapters' : activeView;

  return (
    <header className="topnav" role="banner">
      <button
        type="button"
        className="topnav__brand"
        onClick={() => onNavigate('home')}
        data-testid="nav-brand"
      >
        Wait, Why?
      </button>

      <nav className="topnav__links" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const isActive = effectiveActive === item.view;
          return (
            <button
              key={item.view}
              type="button"
              className={`topnav__link ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onNavigate(item.view)}
              data-testid={`nav-${item.view}`}
            >
              <span>{item.label}</span>
              {item.view === 'progress' && dueCount > 0 && (
                <span className="topnav__badge" aria-label={`${dueCount} due reviews`}>
                  {dueCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
