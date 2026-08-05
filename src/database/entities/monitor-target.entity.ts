import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne } from 'typeorm';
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

  @ManyToOne(() => User)
  user: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
