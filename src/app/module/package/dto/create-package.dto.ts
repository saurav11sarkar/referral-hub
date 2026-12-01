import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  PACKAGE_STATUSES,
  type PackageStatus,
} from '../entities/package.entity';

export class CreatePackageDto {
  @ApiProperty({ example: 'Starter Package' })
  @IsString()
  @Matches(/\S/)
  name!: string;

  @ApiPropertyOptional({ example: 'শুরুর প্যাকেজ' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 100, minimum: 0.01, description: 'Price in BDT' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  price!: number;

  @ApiProperty({ example: 5, type: 'integer', minimum: 0, maximum: 5 })
  @IsInt()
  @Min(0)
  @Max(5)
  generationCount!: number;

  @ApiProperty({
    example: 5,
    minimum: 0,
    description: 'Commission per generation in BDT',
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  perGeneration!: number;

  @ApiPropertyOptional({ enum: PACKAGE_STATUSES, default: 'active' })
  @IsOptional()
  @IsIn(PACKAGE_STATUSES)
  status?: PackageStatus;
}
