/**
 * KBArticleStatus enum — article lifecycle.
 * draft → published → archived
 */
export enum KBArticleStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  ARCHIVED = 'archived',
}

export const KB_ARTICLE_STATUS_TRANSITIONS: Record<KBArticleStatus, KBArticleStatus[]> = {
  [KBArticleStatus.DRAFT]: [KBArticleStatus.PUBLISHED, KBArticleStatus.ARCHIVED],
  [KBArticleStatus.PUBLISHED]: [KBArticleStatus.ARCHIVED],
  [KBArticleStatus.ARCHIVED]: [KBArticleStatus.DRAFT],
};
