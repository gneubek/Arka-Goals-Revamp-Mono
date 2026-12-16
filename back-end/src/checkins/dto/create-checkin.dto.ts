import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class GoalUpdateDto {
  @IsString() goalId: string;
  @IsIn(['HABIT_PROCESS', 'OUTCOME']) measureType: 'HABIT_PROCESS' | 'OUTCOME';
  @IsOptional() @IsString() @MaxLength(5000) results?: string;
  @IsOptional() @IsInt() @Min(0) actualCount?: number;
  @IsOptional() @IsInt() @Min(0) nextCount?: number;
  @IsOptional() @IsIn(['YES', 'PARTIAL', 'NO', 'NA']) execution?: string;
  @IsOptional()
  @IsIn(['ON_TRACK', 'AT_RISK', 'BEHIND', 'COMPLETE'])
  quarterStatus?: string;
  @IsOptional() @IsInt() @Min(0) progress?: number;
  @IsOptional() @IsString() @MaxLength(5000) commitment?: string;
}

export class CreateCheckInDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GoalUpdateDto)
  goalUpdates?: GoalUpdateDto[];
  @IsBoolean()
  completedGoal: boolean;

  @IsString()
  @MaxLength(5000)
  results: string;

  @IsString()
  @MaxLength(5000)
  commitments: string;

  @IsString()
  @MaxLength(5000)
  wins: string;

  @IsString()
  @MaxLength(5000)
  frictions: string;

  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;
}
