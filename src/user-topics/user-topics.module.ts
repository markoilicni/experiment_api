import { Module } from '@nestjs/common';
import { UserTopicsController } from './user-topics.controller.js';
import { UserTopicsService } from './user-topics.service.js';

@Module({
  controllers: [UserTopicsController],
  providers: [UserTopicsService],
  exports: [UserTopicsService],
})
export class UserTopicsModule {}
