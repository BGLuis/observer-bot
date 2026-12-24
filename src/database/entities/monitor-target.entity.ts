import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  Unique,
} from 'typeorm';
import { OutboundDestination } from './outbound-destination.entity';
import { User } from './user.entity';

export enum MonitorType {
  HTTP = 'HTTP',
  PING = 'PING',
  TCP = 'TCP',
}

export enum MonitorStatus {
  UP = 'UP',
  DOWN = 'DOWN',
  FLAPPING = 'FLAPPING',
}

@Entity('monitor_targets')
@Unique(['destination', 'name'])
export class MonitorTarget {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'enum', enum: MonitorType })
  type: MonitorType;

  @Column()
  address: string;

  @Column({ default: 60 })
  intervalSeconds: number;

  @Column({ default: true })
  alertOnDown: boolean;

  @Column({ default: true })
  alertOnUp: boolean;

  @Column({ default: false })
  alertOnFlapping: boolean;

  @Column({ type: 'enum', enum: MonitorStatus, default: MonitorStatus.UP })
  currentStatus: MonitorStatus;

  /** Checagens desde o último resumo diário. */
  @Column({ default: 0 })
  checkCount: number;

  @Column({ default: 0 })
  failedCheckCount: number;

  @ManyToOne(() => User)
  user: User;

  @ManyToOne(() => OutboundDestination, { onDelete: 'CASCADE' })
  destination: OutboundDestination | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
