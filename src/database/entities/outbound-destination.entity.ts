import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne } from 'typeorm';
import { User } from './user.entity';

export enum Platform {
  DISCORD = 'DISCORD',
  TELEGRAM = 'TELEGRAM',
}

@Entity('outbound_destinations')
export class OutboundDestination {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'enum', enum: Platform })
  platform: Platform;

  @Column()
  platformChannelId: string;

  @ManyToOne(() => User)
  user: User;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
