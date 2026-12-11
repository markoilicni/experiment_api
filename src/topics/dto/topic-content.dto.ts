import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsOptional,
  IsString,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class TopicCodeExampleDto {
  @ApiProperty({ example: 'javascript' })
  @IsString()
  @MinLength(1)
  language: string;

  @ApiProperty({
    example: 'function outer() {\n  const x = 1;\n  return () => x;\n}',
  })
  @IsString()
  code: string;

  @ApiPropertyOptional({ example: 'Inner function closes over x' })
  @IsOptional()
  @IsString()
  caption?: string;
}

export class TopicSubtopicDto {
  @ApiProperty({ example: 'Lexical scope' })
  @IsString()
  @MinLength(1)
  title: string;

  @ApiProperty({
    type: [String],
    example: ['Inner functions see outer bindings', 'Scope is fixed at definition time'],
  })
  @IsArray()
  @IsString({ each: true })
  points: string[];
}

export class TopicResourceDto {
  @ApiProperty({ example: 'MDN Closures' })
  @IsString()
  @MinLength(1)
  title: string;

  @ApiProperty({
    example: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures',
  })
  @IsString()
  @MinLength(1)
  url: string;

  @ApiPropertyOptional({
    example: 'Canonical browser-oriented explanation with examples',
  })
  @IsOptional()
  @IsString()
  why?: string;
}

export class TopicContentDto {
  @ApiProperty({
    example: 'Closures let a function keep using variables from the scope where it was created.',
    description: 'Short plain-text preview for lists and cards. One or two sentences, no Markdown.',
  })
  @IsString()
  @MinLength(1)
  summary: string;

  @ApiProperty({
    example: 'A closure is a function that remembers variables from the scope where it was created.',
    description: 'Brief what/why for the topic',
  })
  @IsString()
  intro: string;

  @ApiProperty({
    type: [TopicSubtopicDto],
    description:
      'Outline of what the topic covers. Keep short for small topics; expand for larger ones.',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TopicSubtopicDto)
  subtopics: TopicSubtopicDto[];

  @ApiPropertyOptional({
    type: [TopicCodeExampleDto],
    description: 'Omit or use [] when code does not apply',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TopicCodeExampleDto)
  codeExamples?: TopicCodeExampleDto[];

  @ApiProperty({
    type: [String],
    example: ['Closures capture bindings, not values at call time'],
    description: 'Short durable takeaways',
  })
  @IsArray()
  @IsString({ each: true })
  keyTakeaways: string[];

  @ApiProperty({
    type: [String],
    example: ['Thinking the closed-over variable is copied by value'],
    description:
      'What learners usually misunderstand; typical interview traps',
  })
  @IsArray()
  @IsString({ each: true })
  interviewMisconceptions: string[];

  @ApiProperty({
    type: [TopicResourceDto],
    description: 'Relevant primary resources for the topic',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TopicResourceDto)
  resources: TopicResourceDto[];
}
