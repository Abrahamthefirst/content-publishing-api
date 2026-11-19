import {
  Body,
  Controller,
  Get,
  Logger,
  Post,
  Res,
  Req,
  HttpCode,
  Patch,
  HttpStatus,
} from "@nestjs/common";
import { AuthService } from "../../modules/auth/auth.service";
import {
  LoginReqBodyDTO,
  SignupReqBodyDTO,
  UpdateUserReqBodyDTO,
} from "./dto/auth.dto";
import { Public } from "../../decorators/auth.decorator";
import type { Response, Request } from "express";
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { AuthJWT } from "../../modules/auth/types/jwt.types";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private authService: AuthService) {}

  private logger = new Logger(AuthController.name);

  @Post("signin/basic")
  @Public()
  @ApiOperation({
    summary: "Sign in with email and password",
    description:
      "Returns an access token and sets an httpOnly `refreshToken` cookie.",
  })
  @ApiCreatedResponse({
    description: "Signed in",
    schema: {
      example: {
        message: "Login Successfully",
        data: {
          access_token: "eyJhbGciOi…",
          user: { id: "…", email: "jane@example.com" },
        },
        status_code: "",
      },
    },
  })
  @ApiNotFoundResponse({ description: "Unknown email or wrong password" })
  async login(
    @Body() body: LoginReqBodyDTO,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.logger.debug("Login Request initiated", { body });

    const { user, access_token, refresh_token } =
      await this.authService.login(body);

    res.contentType("application/json");
    res.cookie("refreshToken", refresh_token, {
      expires: new Date(Date.now() + 2592000000),
      path: "/",
      httpOnly: true,
    });

    return {
      message: "Login Successfully",
      data: { access_token, user },
      status_code: 200,
    };
  }

  @Post("signup")
  @Public()
  @ApiOperation({ summary: "Create an account" })
  @ApiCreatedResponse({
    description: "Account created; the new user is returned in `data.user`",
  })
  @ApiBadRequestResponse({ description: "Validation failed" })
  async signup(@Body() body: SignupReqBodyDTO) {
    const res = await this.authService.signup(body);

    return { message: "Account created", data: { user: res }, status_code: "" };
  }

  @Patch("/user")
  @Public()
  @ApiOperation({ summary: "update a user account details" })
  @ApiCreatedResponse({
    description: "Account updated; the new user is returned in `data.user`",
  })
  @ApiBadRequestResponse({ description: "Validation failed" })
  async updateUser(
    @Body() body: UpdateUserReqBodyDTO,
    @Req() req: Request & { user: AuthJWT },
  ) {
    const res = await this.authService.updateUser(req.user.id, {
      type: body.account_type,
      username: body.username,
    });

    return {
      message: "User Updated Succesfully",
      data: { user: res },
      status_code: 200,
    };
  }

  @Post("refresh")
  @Public()
  @ApiCookieAuth("refreshToken")
  @ApiOperation({
    summary: "Exchange the refresh token cookie for a new access token",
  })
  @ApiCreatedResponse({
    description: "New access token",
    schema: {
      example: {
        message: "",
        data: { access_token: "eyJhbGciOi…" },
        status_code: "",
      },
    },
  })
  async refresh(@Req() req: Request) {
    const refreshToken = req.cookies?.["refreshToken"];

    const { access_token } = await this.authService.refreshAuth(refreshToken);

    return { message: "", data: { access_token }, status_code: "" };
  }

  async logout(@Req() req: Request, @Req() res: Response) {
    res.clearCookie("refreshToken");

    return { message: "Logout succesfull", data: {  }, status_code: HttpStatus.OK };
  }
}
