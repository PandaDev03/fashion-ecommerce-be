import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Request,
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Response } from 'express';

import { FilesInterceptor } from '@nestjs/platform-express';
import { Public } from 'src/common/decorators/public.decorator';
import { Roles } from 'src/common/decorators/roles.decorator';
import { UserRole } from 'src/common/enums/role.enum';
import { getErrorMessage } from 'src/common/utils/error.utils';
import { createPaginatedResponse } from 'src/common/utils/function';
import { cloudinaryStorageImage } from '../cloudinary/cloudinary-storage.config';
import { CreateProductVariantDto } from './dto/create-product-variant.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { DeleteManyProductDto } from './dto/delete-many-product.dto';
import { DeleteProductVariantDto } from './dto/delete-product-variant.dto';
import { DeleteProductDto } from './dto/delete-product.dto';
import { GetProductBySlugDto } from './dto/get-product-by-slug.dto';
import { GetProductOptionDto } from './dto/get-product-option.dto';
import { GetProductDto } from './dto/get-product.dto';
import { UpdateProductVariantDto } from './dto/update-product-variant.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductService } from './product.service';

@Controller('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  // @UseGuards(AuthGuard('jwt'))
  @Public()
  @Get()
  async findAll(@Res() res: Response, @Query() getProductDto: GetProductDto) {
    try {
      const { page, pageSize } = getProductDto;
      const result = await this.productService.findAll(getProductDto);

      if (!result)
        return res.status(401).json({
          statusCode: 401,
          message: 'Lấy thông tin sản phẩm thất bại',
        });

      return res.status(200).json({
        statusCode: 200,
        message: 'Lấy thông tin sản phẩm thành công',
        ...createPaginatedResponse(
          { page, pageSize },
          result.total,
          result.products,
        ),
      });
    } catch (error) {
      return res.status(500).json({
        statusCode: 500,
        message: `Lấy thông tin sản phẩm thất bại ${getErrorMessage(error)}`,
      });
    }
  }

  @Public()
  @Get('/slug')
  // @UseGuards(AuthGuard('jwt'))
  async findBySlug(
    @Res() res: Response,
    @Query() getProductBySlugDto: GetProductBySlugDto,
  ) {
    try {
      const result = await this.productService.findBySlug(getProductBySlugDto);

      if (!result)
        return res.status(401).json({
          statusCode: 401,
          message: 'Lấy thông tin sản phẩm thất bại',
        });

      return res.status(200).json({
        statusCode: 200,
        message: 'Lấy thông tin sản phẩm thành công',
        data: result,
      });
    } catch (error) {
      return res.status(500).json({
        statusCode: 500,
        message: `Lấy thông tin sản phẩm thất bại ${getErrorMessage(error)}`,
      });
    }
  }

  @Roles(UserRole.ADMIN)
  @Get('/product-option')
  @UseGuards(AuthGuard('jwt'))
  async getProductOptions(
    @Res() res: Response,
    @Query() getProductOptionDto: GetProductOptionDto,
  ) {
    try {
      const result = await this.productService.getProductOptions(
        getProductOptionDto.productId,
      );

      if (!result)
        return res.status(401).json({
          statusCode: 401,
          message: 'Lấy thông tin thuộc tính thất bại',
        });

      return res.status(200).json({
        statusCode: 200,
        message: 'Lấy thông tin thuộc tính thành công',
        data: result,
      });
    } catch (error) {
      return res.status(500).json({
        statusCode: 500,
        message: `Lấy thông tin thuộc tính thất bại ${getErrorMessage(error)}`,
      });
    }
  }

  @Post()
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(
    FilesInterceptor('files', 50, { storage: cloudinaryStorageImage }),
  )
  async createProduct(
    @Res() res: Response,
    @Request() request: any,
    @Body() createProductDto: CreateProductDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    try {
      if (!files || files.length <= 0)
        return res
          .status(401)
          .json({ message: 'Vui lòng chọn file để tải lên!', statusCode: 401 });

      const result = await this.productService.createProduct({
        createdBy: request.user.userId,
        variables: createProductDto,
        files: files,
      });

      if (!result)
        return res
          .status(401)
          .json({ statusCode: 401, message: 'Thêm mới sản phẩm thất bại' });

      return res.status(200).json({
        statusCode: 200,
        message: 'Thêm mới sản phẩm thành công',
        data: result,
      });
    } catch (error) {
      return res.status(500).json({
        statusCode: 500,
        message: `Thêm mới sản phẩm thất bại: ${getErrorMessage(error)}`,
      });
    }
  }

  @Post('/product-variant')
  @UseGuards(AuthGuard('jwt'))
  async createProductVariant(
    @Res() res: Response,
    @Request() request: any,
    @Body() createProductVariantDto: CreateProductVariantDto,
  ) {
    try {
      const result = await this.productService.createVariant({
        createdBy: request.user.userId,
        variables: createProductVariantDto,
      });

      if (!result)
        return res
          .status(401)
          .json({ statusCode: 401, message: 'Thêm mới biến thể thất bại' });

      return res.status(200).json({
        statusCode: 200,
        message: 'Thêm mới biến thể thành công',
        data: result,
      });
    } catch (error) {
      return res.status(500).json({
        statusCode: 500,
        message: `Thêm mới biến thể thất bại: ${getErrorMessage(error)}`,
      });
    }
  }

  @Put()
  @UseGuards(AuthGuard('jwt'))
  async update(
    @Res() res: Response,
    @Request() request: any,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    try {
      const result = await this.productService.update({
        updatedBy: request.user.userId,
        variables: updateProductDto,
      });

      if (!result)
        return res
          .status(401)
          .json({ statusCode: 401, message: 'Cập nhật sản phẩm thất bại' });

      return res.status(200).json({
        statusCode: 200,
        message: 'Cập nhật sản phẩm thành công',
        data: result,
      });
    } catch (error) {
      return res.status(500).json({
        statusCode: 500,
        message: `Cập nhật sản phẩm thất bại: ${getErrorMessage(error)}`,
      });
    }
  }

  @Put('/product-variant')
  @UseGuards(AuthGuard('jwt'))
  async updateProductVariant(
    @Res() res: Response,
    @Request() request: any,
    @Body() updateProductVariantDto: UpdateProductVariantDto,
  ) {
    try {
      const result = await this.productService.updateVariant({
        updatedBy: request.user.userId,
        variables: updateProductVariantDto,
      });

      if (!result)
        return res
          .status(401)
          .json({ statusCode: 401, message: 'Cập nhật biến thể thất bại' });

      return res.status(200).json({
        statusCode: 200,
        message: 'Cập nhật biến thể thành công',
        data: result,
      });
    } catch (error) {
      return res.status(500).json({
        statusCode: 500,
        message: `Cập nhật biến thể thất bại: ${getErrorMessage(error)}`,
      });
    }
  }

  @Delete('/product-variant')
  @UseGuards(AuthGuard('jwt'))
  async deleteVariants(
    @Res() res: Response,
    @Body() deleteProductVariantDto: DeleteProductVariantDto,
  ) {
    try {
      const result = await this.productService.deleteVariants(
        deleteProductVariantDto?.variantIds,
      );

      if (!result)
        return res
          .status(401)
          .json({ statusCode: 401, message: 'Xóa biến thể thất bại' });

      return res.status(200).json({
        statusCode: 200,
        message: 'Xóa biến thể thành công',
        data: result,
      });
    } catch (error) {
      return res.status(500).json({
        statusCode: 500,
        message: `Xóa biến thể thất bại: ${getErrorMessage(error)}`,
      });
    }
  }

  @Delete('/many')
  @UseGuards(AuthGuard('jwt'))
  async deleteMany(
    @Res() res: Response,
    @Body() deleteManyProductDto: DeleteManyProductDto,
  ) {
    try {
      const result = await this.productService.deleteMany(
        deleteManyProductDto?.ids,
      );

      if (!result)
        return res
          .status(401)
          .json({ statusCode: 401, message: 'Xóa sản phẩm thất bại' });

      return res.status(200).json({
        statusCode: 200,
        message: 'Xóa sản phẩm thành công',
        data: result,
      });
    } catch (error) {
      return res.status(500).json({
        statusCode: 500,
        message: `Xóa sản phẩm thất bại: ${getErrorMessage(error)}`,
      });
    }
  }

  @Delete(':id')
  @UseGuards(AuthGuard('jwt'))
  async delete(
    @Res() res: Response,
    @Param() deleteProductDto: DeleteProductDto,
  ) {
    try {
      const result = await this.productService.delete(deleteProductDto?.id);

      if (!result)
        return res
          .status(401)
          .json({ statusCode: 401, message: 'Xóa sản phẩm thất bại' });

      return res.status(200).json({
        statusCode: 200,
        message: result?.message,
        data: result,
      });
    } catch (error) {
      return res.status(500).json({
        statusCode: 500,
        message: `Xóa sản phẩm thất bại: ${getErrorMessage(error)}`,
      });
    }
  }
}
