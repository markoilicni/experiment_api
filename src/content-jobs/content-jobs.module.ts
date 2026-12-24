import { Module } from '@nestjs/common';
import { ContentJobsController } from './content-jobs.controller.js';
import { ContentJobsService } from './content-jobs.service.js';

@Module({
  controllers: [ContentJobsController],
  providers: [ContentJobsService],
})
export class ContentJobsModule {}
