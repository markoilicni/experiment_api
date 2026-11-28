import { Module } from '@nestjs/common';
import { UserDisciplinesController } from './user-disciplines.controller.js';
import { UserDisciplinesService } from './user-disciplines.service.js';

@Module({
  controllers: [UserDisciplinesController],
  providers: [UserDisciplinesService],
  exports: [UserDisciplinesService],
})
export class UserDisciplinesModule {}
