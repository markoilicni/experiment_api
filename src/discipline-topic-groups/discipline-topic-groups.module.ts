import { Module } from '@nestjs/common';
import { DisciplineTopicGroupsController } from './discipline-topic-groups.controller.js';
import { DisciplineTopicGroupsService } from './discipline-topic-groups.service.js';

@Module({
  controllers: [DisciplineTopicGroupsController],
  providers: [DisciplineTopicGroupsService],
  exports: [DisciplineTopicGroupsService],
})
export class DisciplineTopicGroupsModule {}
