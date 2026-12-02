import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsMongoId,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { MOBILE_PAYMENT_METHODS } from '../../order/entities/order.entity';

export class CreatePackagePurchaseDto {
  @ApiProperty({ example: '6afe9dc464d058c4cdd58b3f' })
  @IsMongoId()
  packageId!: string;

  @ApiProperty({ enum: MOBILE_PAYMENT_METHODS, example: 'bkash' })
  @IsIn(MOBILE_PAYMENT_METHODS)
  paymentMethod!: (typeof MOBILE_PAYMENT_METHODS)[number];

  @ApiProperty({ example: '01710000000' })
  @IsString()
  @Matches(/\S/)
  senderPhone!: string;

  @ApiProperty({ example: 'A1B2C3D4E5' })
  @IsString()
  @Matches(/\S/)
  transactionId!: string;
}

export class RejectPackagePurchaseDto {
  @ApiPropertyOptional({ example: 'Transaction ID could not be verified' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
