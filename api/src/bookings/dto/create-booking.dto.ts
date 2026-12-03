import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateBookingDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  spaceId!: number;

  @IsOptional()
  @IsString()
  date?: string;

  @IsString()
  startTime!: string;

  @IsString()
  endTime!: string;
}
