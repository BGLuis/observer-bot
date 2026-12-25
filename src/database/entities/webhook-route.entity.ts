import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { OutboundDestination } from './outbound-destination.entity';

@Entity('webhook_routes')
@Unique(['destination', 'name'])
export class WebhookRoute {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'char', length: 64 })
  tokenHash: string;

  /**
   * Só nos webhooks do GitHub: ele assina o corpo em vez de enviar o token, e
   * conferir a assinatura exige o segredo original.
   */
  @Column({ type: 'varchar', nullable: true })
  githubSecret: string | null;

  /** Eventos desde o último resumo diário. */
  @Column({ default: 0 })
  eventCount: number;

  @Column({ default: 0 })
  errorCount: number;

  @ManyToOne(() => OutboundDestination, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  destination: OutboundDestination;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
