import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CreateBannerDto } from './dto/create-banner.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Banner, BannerDocument } from './entities/banner.entity';
import { Model } from 'mongoose';
import { User, UserDocument } from '../user/entities/user.entity';
import { fileUpload } from 'src/app/helpers/fileUploder';

@Injectable()
export class BannerService {
  constructor(
    @InjectModel(Banner.name)
    private readonly bannerModel: Model<BannerDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  async CreateBanner(
    adminId: string,
    payload: CreateBannerDto,
    file?: Express.Multer.File,
  ) {
    const admin = await this.userModel.findById(adminId);
    if (!admin) {
      throw new NotFoundException('Admin user not found');
    }
    if (admin.role !== 'admin' && admin.role !== 'superadmin') {
      throw new UnauthorizedException(
        'Only admin or superadmin can create banner',
      );
    }

    let image = payload.image;
    if (file) {
      const { url } = await fileUpload.uploadToCloudinary(file, 'image');
      image = url;
    }

    const result = await this.bannerModel.create({
      ...payload,
      ...(image ? { image } : {}),
      adminId: admin._id,
    });

    return result;
  }
}
