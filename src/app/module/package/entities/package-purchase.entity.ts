import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongoSchema, Types } from 'mongoose';
import { MOBILE_PAYMENT_METHODS } from '../../order/entities/order.entity';
import { User } from '../../user/entities/user.entity';
import { Package } from './package.entity';

@Schema({ timestamps: true })
export class PackagePurchase {
  @Prop({ type: MongoSchema.Types.ObjectId, ref: User.name, required: true })
  userId!: Types.ObjectId;

  @Prop({ type: MongoSchema.Types.ObjectId, ref: Package.name, required: true })
  packageId!: Types.ObjectId;

  @Prop({ required: true })
  packageName!: string;

  @Prop({ required: true })
  amount!: number;

  @Prop({ required: true })
  generationCount!: number;

  @Prop({ required: true })
  perGeneration!: number;

  @Prop({ type: String, enum: MOBILE_PAYMENT_METHODS, required: true })
  paymentMethod!: (typeof MOBILE_PAYMENT_METHODS)[number];

  @Prop({ required: true })
  senderPhone!: string;

  @Prop({ required: true })
  transactionId!: string;

  @Prop({
    type: String,
    enum: ['pending', 'active', 'rejected'],
    default: 'pending',
  })
  status!: 'pending' | 'active' | 'rejected';

  @Prop({ trim: true })
  rejectionNote?: string;

  @Prop({ type: MongoSchema.Types.ObjectId, ref: User.name })
  rejectedBy?: Types.ObjectId;

  @Prop({ type: MongoSchema.Types.ObjectId, ref: User.name })
  approvedBy?: Types.ObjectId;

  @Prop()
  activatedAt?: Date;
}

export const PackagePurchaseSchema =
  SchemaFactory.createForClass(PackagePurchase);
PackagePurchaseSchema.index(
  { paymentMethod: 1, transactionId: 1 },
  { unique: true },
);
PackagePurchaseSchema.index({ userId: 1, createdAt: -1 });
PackagePurchaseSchema.index({ status: 1, createdAt: -1 });
