/**
 * KnownError entity — documented known error with workaround,
 * converted from a resolved problem.
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
  ManyToOne,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Problem } from './problem.entity';
import { User } from '../../auth/entities/user.entity';
import { KBArticle } from '../../kb/entities/kb-article.entity';

@Entity('known_errors')
export class KnownError {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'problem_id', type: 'uuid' })
  problemId: string;

  @Column({ type: 'text' })
  errorSummary: string;

  @Column({ name: 'kb_article_id', type: 'uuid', nullable: true })
  kbArticleId?: string;

  @Column({ name: 'created_by', type: 'uuid' })
  createdById: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  // Relations
  @OneToOne(() => Problem)
  @JoinColumn({ name: 'problem_id' })
  problem?: Problem;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  createdBy?: User;

  @ManyToOne(() => KBArticle)
  kbArticle?: KBArticle;
}
