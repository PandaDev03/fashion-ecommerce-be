import {
  BadRequestException,
  Body,
  Controller,
  InternalServerErrorException,
  NotFoundException,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';

import { Public } from 'src/common/decorators/public.decorator';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { SignInWIthGoogleDto } from './dto/sign-in-with-google.dto';
import { SignInDto } from './dto/sign-in.dto';
import { SignUpDto } from './dto/sign-up.dto';
import { RefreshTokenGuard } from './guards/refresh-token.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly userService: UserService,
    private readonly configService: ConfigService,
  ) {}

  private getCookieOptions(maxAge: number, isProd: boolean) {
    return {
      httpOnly: true,
      secure: isProd,
      maxAge: maxAge,
      sameSite: 'lax' as const,
    };
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) return error?.message;
    if (typeof error === 'string') return error;

    if (
      typeof error === 'object' &&
      error !== null &&
      'message' in error &&
      typeof error?.message === 'string'
    )
      return error?.message as string;

    return 'Lỗi không xác định';
  }

  @Public()
  @Post('/sign-up')
  async signUp(
    @Res() res: Response,
    @Body(ValidationPipe) signUpDto: SignUpDto,
  ) {
    try {
      const isEmailExisted = await this.userService.checkEmailExisted(
        signUpDto.email,
      );

      if (isEmailExisted)
        return res
          .status(400)
          .json({ statusCode: 400, message: 'Email đã được sử dụng' });

      const result = await this.authService.signUp(signUpDto);

      return res.status(200).json({
        statusCode: 200,
        message: 'Đăng ký tài khoản thành công',
        data: result,
      });
    } catch (error: unknown) {
      return res.status(500).json({
        statusCode: 500,
        message: `Đăng ký thất bại: ${this.getErrorMessage(error)}`,
      });
    }
  }

  @Public()
  @Post('/sign-in')
  async signIn(
    @Res() res: Response,
    @Body(ValidationPipe) signInDto: SignInDto,
  ) {
    try {
      const { email, password } = signInDto;
      const user = await this.authService.validateUser(email, password);

      if (!user)
        throw new UnauthorizedException('Sai tên tài khoản hoặc mật khẩu');

      const result = await this.authService.signIn(signInDto);

      if (!result)
        return res.status(401).json({
          statusCode: 401,
          message: 'Đăng nhập thất bại: Sai tên tài khoản hoặc mật khẩu!',
        });

      const isProd =
        this.configService.get<string>('NODE_ENV') === 'production';
      const maxAge = 7 * 24 * 60 * 60 * 1000;

      res.cookie(
        'refreshToken',
        result.refreshToken,
        this.getCookieOptions(maxAge, isProd),
      );

      return res.status(200).json({
        statusCode: 200,
        message: 'Đăng nhập thành công',
        data: { accessToken: result.accessToken },
      });
    } catch (error: unknown) {
      if (
        error instanceof InternalServerErrorException ||
        error instanceof BadRequestException
      )
        throw error;

      return res.status(500).json({
        statusCode: 500,
        message: `Đăng nhập thất bại: ${this.getErrorMessage(error)}`,
      });
    }
  }

  @Public()
  @Post('/sign-in-with-google')
  async signInWithGoogle(
    @Res() res: Response,
    @Body(ValidationPipe) signInWithGoogleDto: SignInWIthGoogleDto,
  ) {
    try {
      const { accessToken } = signInWithGoogleDto;
      const googleUser = await this.authService.verifyGoogleToken(accessToken);

      if (!googleUser)
        return res.status(401).json({
          statusCode: 401,
          message: 'Google token không hợp lệ',
        });

      const user = await this.authService.findOrCreateGoogleUser(googleUser);
      if (!user) throw new NotFoundException(`Không tìm thấy người dùng`);

      const result = await this.authService.googleSignIn(user.email);

      const isProd =
        this.configService.get<string>('NODE_ENV') === 'production';
      const maxAge = 7 * 24 * 60 * 60 * 1000;

      res.cookie(
        'refreshToken',
        result.refreshToken,
        this.getCookieOptions(maxAge, isProd),
      );

      return res.status(200).json({
        statusCode: 200,
        message: 'Đăng nhập thành công',
        data: { accessToken: result.accessToken },
      });
    } catch (error: unknown) {
      return res.status(500).json({
        statusCode: 500,
        message: `Đăng nhập thất bại: ${this.getErrorMessage(error)}`,
      });
    }
  }

  @Public()
  @UseGuards(RefreshTokenGuard)
  @Post('refresh')
  async refreshTokens(
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      const { userId, userName, role } = req.user;
      const newAccessToken = await this.authService.getAccessToken(
        userId,
        userName,
        role,
      );
      const newRefreshToken =
        await this.authService.getAndSaveRefreshToken(userId);

      const isProd =
        this.configService.get<string>('NODE_ENV') === 'production';
      const maxAge = 7 * 24 * 60 * 60 * 1000;

      res.cookie(
        'refreshToken',
        newRefreshToken,
        this.getCookieOptions(maxAge, isProd),
      );

      return res.status(200).json({
        statusCode: 200,
        message: 'Làm mới token thành công',
        data: { accessToken: newAccessToken },
      });
    } catch (error: unknown) {
      return res.status(500).json({
        statusCode: 500,
        message: `Refresh token thất bại: ${this.getErrorMessage(error)}`,
      });
    }
  }

  @UseGuards(RefreshTokenGuard)
  @Post('sign-out')
  async signOut(@Req() req: any, @Res({ passthrough: true }) res: Response) {
    try {
      await this.userService.removeRefreshToken(req.user.userId);

      res.clearCookie('refreshToken');

      return res
        .status(200)
        .json({ statusCode: 200, message: 'Đăng xuất thành công' });
    } catch (error: unknown) {
      return res.status(500).json({
        statusCode: 500,
        message: `Đăng xuất thất bại: ${this.getErrorMessage(error)}`,
      });
    }
  }

  @Public()
  @Post('/request-password-reset')
  async requestPasswordReset(
    @Res() res: Response,
    @Body() requestPasswordResetDto: RequestPasswordResetDto,
  ) {
    try {
      await this.authService.requestPasswordReset(
        requestPasswordResetDto.email,
      );

      return res.status(200).json({
        statusCode: 200,
        message:
          'Yêu cầu đã được ghi nhận. Nếu email này đã đăng ký, bạn sẽ nhận được hướng dẫn đổi mật khẩu trong hộp thư đến (kiểm tra cả hòm thư Spam)',
      });
    } catch (error: unknown) {
      return res.status(500).json({
        statusCode: 500,
        message: `Không thể xử lý yêu cầu: ${this.getErrorMessage(error)}`,
      });
    }
  }

  @Public()
  @Post('/reset-password')
  async resetPassword(
    @Res() res: Response,
    @Body() resetPasswordDto: ResetPasswordDto,
  ) {
    try {
      const { token, newPassword } = resetPasswordDto;
      await this.authService.resetPasswordWithToken(token, newPassword);

      return res.status(200).json({
        statusCode: 200,
        message:
          'Mật khẩu của bạn đã được cập nhật thành công. Vui lòng sử dụng mật khẩu mới để đăng nhập',
      });
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        (('name' in error && error.name === 'TokenExpiredError') ||
          ('status' in error && error.status === 400))
      )
        throw new BadRequestException(
          'Liên kết khôi phục mật khẩu đã hết hạn hoặc không hợp lệ.',
        );

      throw new InternalServerErrorException(
        `Không thể thực hiện đổi mật khẩu: ${this.getErrorMessage(error)}`,
      );
    }
  }
}
