import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreatePackageDto } from './dto/create-package.dto';
import { Package } from './entities/package.entity';

@Injectable()
export class PackageService {
  constructor(
    @InjectModel(Package.name) private readonly packageModel: Model<Package>,
  ) {}

  createPackage(userId: string, dto: CreatePackageDto) {
    return this.packageModel.create({ ...dto, createBy: userId });
  }

  getAllPackages() {
    return this.packageModel.find().sort({ createdAt: -1 }).exec();
  }
}
