/**
 * KBArticle entity — knowledge base article.
 * Supports full-text search, AI-generated content, and user feedback.
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { KBCategory } from './kb-category.entity';
import { KBArticleStatus } from '../enums/kb-article-status.enum';
import { KBFeedback } from './kb-feedback.entity';

@Entity('kb_articles')
export class KBArticle {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId?: string;

  @Column({ type: 'varchar', length: 500 })
  title: string;

  @Column({ type: 'varchar', length: 200 })
  slug: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'text', nullable: true })
  summary?: string;

  @Column({ name: 'tags', type: 'jsonb', default: '[]' })
  tags: string[];

  @Column({
    type: 'varchar',
    length: 50,
    default: KBArticleStatus.DRAFT,
  })
  status: KBArticleStatus;

  @Column({ name: 'author_id', type: 'uuid' })
  authorId: string;

  @Column({ name: 'ai_generated', type: 'boolean', default: false })
  aiGenerated: boolean;

  @Column({ name: 'ai_source_ticket_id', type: 'uuid', nullable: true })
  aiSourceTicketId?: string;

  @Column({ name: 'view_count', type: 'int', default: 0 })
  viewCount: number;

  @Column({ name: 'helpful_count', type: 'int', default: 0 })
  helpfulCount: number;

  @Column({ name: 'not_helpful_count', type: 'int', default: 0 })
  notHelpfulCount: number;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;

  // Relations
  @ManyToOne(() => KBCategory)
  @JoinColumn({ name: 'category_id' })
  category?: KBCategory;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'author_id' })
  author?: User;

  @OneToMany(() => KBFeedback, (feedback) => feedback.article)
  feedback?: KBFeedback[];

  get helpfulnessScore(): number {
    const total = this.helpfulCount + this.notHelpfulCount;
    return total > 0 ? this.helpfulCount / total : 0;
  }
}
