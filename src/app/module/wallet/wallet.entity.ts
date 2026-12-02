import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongoSchema, Types } from 'mongoose';
import { MOBILE_PAYMENT_METHODS } from '../order/entities/order.entity';
import { User } from '../user/entities/user.entity';

export const WITHDRAWAL_STATUSES = ['pending', 'paid', 'rejected'] as const;
export type WithdrawalStatus = (typeof WITHDRAWAL_STATUSES)[number];

@Schema({ timestamps: true })
export class Withdrawal {
  @Prop({ type: MongoSchema.Types.ObjectId, ref: User.name, required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true })
  amount!: number;

  @Prop({ type: String, enum: MOBILE_PAYMENT_METHODS, required: true })
  paymentMethod!: string;

  @Prop({ required: true })
  phoneNumber!: string;

  @Prop({ type: String, enum: WITHDRAWAL_STATUSES, default: 'pending' })
  status!: WithdrawalStatus;

  @Prop()
  paymentReference?: string;

  @Prop()
  note?: string;

  @Prop({ type: MongoSchema.Types.ObjectId, ref: User.name })
  reviewedBy?: Types.ObjectId;

  @Prop()
  reviewedAt?: Date;
}

export const WithdrawalSchema = SchemaFactory.createForClass(Withdrawal);
WithdrawalSchema.index({ userId: 1, status: 1, createdAt: -1 });
WithdrawalSchema.index({ status: 1, createdAt: -1 });
WithdrawalSchema.index(
  { paymentMethod: 1, paymentReference: 1 },
  {
    unique: true,
    partialFilterExpression: { paymentReference: { $type: 'string' } },
  },
);

@Schema({ timestamps: true })
export class GenerationCommission {
  @Prop({
    type: MongoSchema.Types.ObjectId,
    ref: User.name,
    required: true,
    index: true,
  })
  userId!: Types.ObjectId;

  @Prop({
    type: MongoSchema.Types.ObjectId,
    ref: 'PackagePurchase',
    required: true,
  })
  packagePurchaseId!: Types.ObjectId;

  @Prop({ required: true, min: 0 })
  amount!: number;
}

export const GenerationCommissionSchema =
  SchemaFactory.createForClass(GenerationCommission);
GenerationCommissionSchema.index(
  { packagePurchaseId: 1, userId: 1 },
  { unique: true },
);
