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

@Entity('heartbeats')
@Unique(['destination', 'name'])
export class Heartbeat {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  intervalMinutes: number;

  /** Começa com a data de criação, para que o primeiro sinal também tenha prazo. */
  @Column({ type: 'datetime' })
  lastSignalAt: Date;

  @Column({ default: false })
  isLate: boolean;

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
