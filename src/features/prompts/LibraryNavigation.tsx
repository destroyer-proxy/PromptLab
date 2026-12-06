import { LibraryBig, Plus, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Collection } from './organization';
import type { Category, Prompt } from './types';

interface NavigationProps {
  logo: string;
  prompts: Prompt[];
  categories: Category[];
  active: Collection;
  settings: ReactNode;
  canManage: boolean;
  onSelect: (collection: Collection) => void;
  onCreate: () => void;
}

export function LibraryNavigation({
  logo,
  prompts,
  categories,
  active,
  settings,
  canManage,
  onSelect,
  onCreate,
}: NavigationProps) {
  const counts = new Map<string, number>();
  let favorites = 0;
  for (const prompt of prompts) {
    const key = prompt.category ?? '';
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (prompt.isFavorite) favorites += 1;
  }

  function item(
    id: Collection,
    title: string,
    total: number,
    icon?: ReactNode,
  ) {
    return (
      <button
        type="button"
        key={id}
        className="collection-item"
        aria-current={active === id ? 'page' : undefined}
        onClick={() => onSelect(id)}
      >
        {icon}
        <span className="collection-name">{title}</span>
        <span className="collection-count">{total}</span>
      </button>
    );
  }

  return (
    <aside className="sidebar library-sidebar">
      <div className="brand flex items-center gap-2.5">
        <img src={logo} width="34" height="34" alt="" />
        <span>PromptLab</span>
      </div>
      <nav aria-label="Workspace" className="collection-navigation">
        <div className="collection-primary">
          {item(
            'all',
            'All prompts',
            prompts.length,
            <LibraryBig size={17} aria-hidden="true" />,
          )}
          {item(
            'favorites',
            'Favorites',
            favorites,
            <Star size={17} aria-hidden="true" />,
          )}
        </div>
        <div className="category-navigation">
          <div className="category-heading">
            <h2>Categories</h2>
            {canManage && (
              <button
                type="button"
                aria-label="New category"
                title="New category"
                onClick={onCreate}
              >
                <Plus size={17} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="category-links">
            {item('uncategorized', 'Uncategorized', counts.get('') ?? 0)}
            {categories.map(({ id, name }) =>
              item(`category:${id}`, name, counts.get(id) ?? 0),
            )}
          </div>
        </div>
      </nav>
      <details className="library-settings" open>
        <summary>Settings</summary>
        {settings}
      </details>
    </aside>
  );
}
