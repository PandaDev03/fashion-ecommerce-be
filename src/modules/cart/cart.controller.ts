import { Body, Controller, Post, Res } from '@nestjs/common';
import type { Response } from 'express';

import { Public } from 'src/common/decorators/public.decorator';
import { getErrorMessage } from 'src/common/utils/error.utils';
import { CartService } from './cart.service';
import { GetCartDto } from './dto/get-cart.dto';

@Controller('carts')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Public()
  @Post()
  async findCartItems(@Res() res: Response, @Body() getCartDto: GetCartDto) {
    try {
      const result = await this.cartService.findCartItems(getCartDto.items);

      if (!result)
        return res.status(401).json({
          statusCode: 401,
          message: 'Lấy thông tin giỏ hàng thất bại',
        });

      return res.status(200).json({
        statusCode: 200,
        message: 'Lấy thông tin giỏ hàng thành công',
        data: result.data,
      });
    } catch (error) {
      return res.status(500).json({
        statusCode: 500,
        message: `Lấy thông tin giỏ hàng thất bại ${getErrorMessage(error)}`,
      });
    }
  }
}
