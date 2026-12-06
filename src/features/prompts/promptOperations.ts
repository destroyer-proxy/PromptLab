import { normalizeTags } from './organization.ts';
import type { Prompt } from './types';

export interface PromptDraft {
  title: string;
  description: string;
  content: string;
  category?: string;
  tags?: string[];
}

export function savePrompt(draft: PromptDraft, original?: Prompt): Prompt {
  const title = draft.title.trim();
  if (!title || !draft.content.trim()) {
    throw new Error('Enter a title and prompt content.');
  }

  const updatedAt = new Date().toISOString();
  const prompt: Prompt = {
    id: original?.id ?? crypto.randomUUID(),
    tags: [],
    isFavorite: false,
    createdAt: updatedAt,
    ...original,
    title,
    content: draft.content,
    updatedAt,
  };
  const description = draft.description.trim();
  if (description) prompt.description = description;
  else delete prompt.description;
  if (draft.category !== undefined) {
    if (draft.category) prompt.category = draft.category;
    else delete prompt.category;
  }
  if (draft.tags !== undefined) prompt.tags = normalizeTags(draft.tags);
  return prompt;
}
