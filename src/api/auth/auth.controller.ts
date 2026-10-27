import { Body, Controller, Get, Logger, Post, Res } from "@nestjs/common";
import { AuthService } from "../../modules/auth/auth.service";
import { LoginReqBodyDTO, SignupReqBodyDTO } from "./dto/auth.dto";
import { Public } from "../../decorators/auth.decorator";
import type { Response } from "express";

@Controller("auth")
export class AuthController {
  constructor(private authService: AuthService) {}

  private logger = new Logger(AuthController.name);

  @Post("signin/basic")
  @Public()
  async login(
    @Body() body: LoginReqBodyDTO,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.logger.debug("Login Request initiated", { body });

    const { user, access_token, refresh_token } =
      await this.authService.login(body);

    res.contentType("application/json");
    res.cookie("refresh_token", refresh_token, {
      expires: new Date(Date.now() + 2592000000),
      path: "/",
      httpOnly: true,
    });

    return {
      message: "Login Successfully",
      data: { access_token, user },
      status_code: "",
    };
  }

  @Post("signup")
  @Public()
  async signup(@Body() body: SignupReqBodyDTO) {
    const res = await this.authService.signup(body);
    console.log("Signup Response ", res);

    return { message: "", data: {user: res}, status_code: "" };
  }
}
