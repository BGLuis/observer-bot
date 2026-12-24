import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  Unique,
} from 'typeorm';
import { User } from './user.entity';

export enum Platform {
  DISCORD = 'DISCORD',
  TELEGRAM = 'TELEGRAM',
}

@Entity('outbound_destinations')
@Unique(['platform', 'platformChannelId'])
export class OutboundDestination {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'enum', enum: Platform })
  platform: Platform;

  @Column()
  platformChannelId: string;

  /** Cargo mencionado nas notificações de erro. */
  @Column({ type: 'varchar', nullable: true })
  mentionRoleId: string | null;

  @Column({ default: false })
  dailySummary: boolean;

  @ManyToOne(() => User)
  user: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
