import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsBoolean } from 'class-validator';

export class SetMainDisciplineDto {
  @ApiProperty({
    example: true,
    description: 'Must be true. Marks this assigned discipline as the user main discipline.',
  })
  @IsBoolean()
  @Equals(true)
  isMain: true;
}
