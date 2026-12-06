/**
 * A serializable prompt. Keep its ID stable and use UTC ISO 8601 timestamps.
 */
export interface Prompt {
  id: string;
  title: string;
  content: string;
  description?: string;
  category?: string;
  tags: string[];
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
}
