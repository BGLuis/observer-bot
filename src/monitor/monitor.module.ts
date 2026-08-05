import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { MonitorService } from './monitor.service';

@Module({
  imports: [DatabaseModule], // Precisamos importar para ter acesso aos Repositories
  providers: [MonitorService],
})
export class MonitorModule {}
