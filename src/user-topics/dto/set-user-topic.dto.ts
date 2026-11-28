import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetUserTopicDto {
  @ApiProperty({
    example: true,
    description:
      'true creates or keeps a checked skill row. false deletes the row so the user no longer has the skill.',
  })
  @IsBoolean()
  checked: boolean;
}
