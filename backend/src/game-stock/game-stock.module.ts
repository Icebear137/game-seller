import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { GameStockService } from './game-stock.service';

@Module({
  imports: [NotificationsModule],
  providers: [GameStockService],
  exports: [GameStockService],
})
export class GameStockModule {}
