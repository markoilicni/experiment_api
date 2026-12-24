import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { CommentsModule } from './comments/comments.module.js';
import { ContentJobsModule } from './content-jobs/content-jobs.module.js';
import { DisciplineTopicGroupsModule } from './discipline-topic-groups/discipline-topic-groups.module.js';
import { DisciplinesModule } from './disciplines/disciplines.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { TopicGroupsModule } from './topic-groups/topic-groups.module.js';
import { TopicsModule } from './topics/topics.module.js';
import { UserDisciplinesModule } from './user-disciplines/user-disciplines.module.js';
import { UserTopicsModule } from './user-topics/user-topics.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    UsersModule,
    AuthModule,
    DisciplinesModule,
    TopicGroupsModule,
    DisciplineTopicGroupsModule,
    TopicsModule,
    ContentJobsModule,
    UserDisciplinesModule,
    UserTopicsModule,
    CommentsModule,
  ],
})
export class AppModule {}
