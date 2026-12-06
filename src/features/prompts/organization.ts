import type { Category, Prompt } from './types';

export type Collection =
  'all' | 'favorites' | 'uncategorized' | `category:${string}`;
export type SortOrder = 'updated' | 'created' | 'title-asc' | 'title-desc';

export function matchKey(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/i\u0307|ı/g, 'i')
    .normalize('NFC');
}

export function normalizeTags(tags: string[]): string[] {
  const unique = new Map<string, string>();
  for (const tag of tags) {
    const label = tag.trim();
    const key = matchKey(label);
    if (label && !unique.has(key)) unique.set(key, label);
  }
  return [...unique.values()];
}

export function nameCategory(
  categories: Category[],
  name: string,
  id: string = crypto.randomUUID(),
): Category {
  const label = name.trim();
  if (!label) throw new Error('Enter a category name.');
  if (
    categories.some(
      (category) =>
        category.id !== id && matchKey(category.name) === matchKey(label),
    )
  ) {
    throw new Error('A category with that name already exists.');
  }
  return { id, name: label };
}

export function removeCategory(
  prompts: Prompt[],
  categoryId: string,
): Prompt[] {
  return prompts.map((prompt) => {
    if (prompt.category !== categoryId) return prompt;
    const next = { ...prompt };
    delete next.category;
    return next;
  });
}

export function toggleFavorite(prompt: Prompt): Prompt {
  return { ...prompt, isFavorite: !prompt.isFavorite };
}

const titles = new Intl.Collator(undefined, {
  sensitivity: 'base',
  numeric: true,
});

export function selectPrompts(
  prompts: Prompt[],
  categories: Category[],
  collection: Collection,
  query: string,
  tag: string,
  sort: SortOrder,
): Prompt[] {
  const names = new Map(categories.map(({ id, name }) => [id, name]));
  const needle = matchKey(query.trim());
  const visible = prompts.filter((prompt) => {
    if (collection === 'favorites' && !prompt.isFavorite) return false;
    if (collection === 'uncategorized' && prompt.category) return false;
    if (
      collection.startsWith('category:') &&
      collection.slice(9) !== prompt.category
    )
      return false;
    if (tag && !prompt.tags.some((label) => matchKey(label.trim()) === tag))
      return false;
    return (
      !needle ||
      [
        prompt.title,
        prompt.content,
        prompt.description ?? '',
        names.get(prompt.category ?? '') ?? '',
        ...prompt.tags,
      ].some((value) => matchKey(value).includes(needle))
    );
  });

  return visible.sort((a, b) => {
    switch (sort) {
      case 'created':
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      case 'title-asc':
        return titles.compare(a.title, b.title);
      case 'title-desc':
        return titles.compare(b.title, a.title);
      case 'updated':
        return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    }
  });
}
