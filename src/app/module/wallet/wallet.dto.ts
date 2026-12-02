import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MOBILE_PAYMENT_METHODS } from '../order/entities/order.entity';

export class CreateWithdrawalDto {
  @ApiProperty({ example: 20, minimum: 0.01 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(Number.MAX_SAFE_INTEGER / 100)
  amount!: number;

  @ApiProperty({ enum: MOBILE_PAYMENT_METHODS, example: 'bkash' })
  @IsIn(MOBILE_PAYMENT_METHODS)
  paymentMethod!: string;

  @ApiProperty({ example: '01710000000' })
  @IsString()
  @Matches(/^(?:\+?88)?01[0-9]{9}$/)
  phoneNumber!: string;
}

export class PayWithdrawalDto {
  @ApiProperty({ example: 'PAYOUTABC123' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  paymentReference!: string;
}

export class RejectWithdrawalDto {
  @ApiPropertyOptional({ example: 'Payment details could not be verified' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
