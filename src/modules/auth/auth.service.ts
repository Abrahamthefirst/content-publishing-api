import {
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { UserRepository } from "../repositories/user.repository";
import { comparePassword, hashPassword } from "../../utils/password";
import { JwtService } from "@nestjs/jwt";
import type { AuthJWT } from "./types/jwt.types";
import { USER_ROLE } from "../users/types/user.types";
import { PaystackService } from "../payment/gateway/paystack.service";
@Injectable()
export class AuthService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly jwtService: JwtService,
    private readonly paystack: PaystackService,
  ) {}
  private logger = new Logger(AuthService.name);

  async login(input: { email: string; password: string }) {
    const { email, password } = input;

    const user = await this.userRepo.getByEmail(email);

    if (!user) {
      throw new NotFoundException("Invalid Credentials");
    }

    const pwdCheck = await comparePassword(password, user.password);

    if (!pwdCheck) {
      throw new NotFoundException("Invalid Credentials");
    }

    const activeSub = user.subscriptions[0];
    const payload: AuthJWT = {
      id: user.id,
      email: user.email,
      account_type: user.type as USER_ROLE,
      sub_tier: activeSub?.tier,
      sub_status: activeSub?.status,
    };

    const accessToken = this.jwtService.sign(payload);

    const refreshToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_REFRESH_SECRET,
      expiresIn: "7d",
    });

    if (user.password) {
      delete (user as { password?: string }).password;
    }

    return { user, access_token: accessToken, refresh_token: refreshToken };
  }

  async signup(input: {
    email: string;
    password: string;
    username: string;
    
    account_type: USER_ROLE;
  }) {
    try {
      const { email, password, username } = input;

      const hashedPassword = await hashPassword(password);

      const user = await this.userRepo.create({
        email,
        password: hashedPassword,
        username,
        type: input.account_type
      });

      if (user.password) {
        delete (user as { password?: string }).password;
      }

      return user;
    } catch (error) {
      throw error;
    }
  }

  async updateUser(id: string, input: { username: string; type: USER_ROLE }) {
    try {
      const user = await this.userRepo.updateUser(id, input);
      return user;
    } catch (error) {
      throw error;
    }
  }

  async refreshAuth(token: string | undefined) {
    if (!token) {
      throw new UnauthorizedException();
    }

    let claims: AuthJWT;
    try {
      claims = await this.jwtService.verifyAsync<AuthJWT>(token, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
    } catch {
      throw new UnauthorizedException();
    }
    const user = await this.userRepo.getById(claims.id);

    if (!user) {
      throw new NotFoundException("user not found");
    }
    const activeSub = user.subscriptions[0];
    const payload: AuthJWT = {
      id: user.id,
      email: user.email,
      account_type: user.type as USER_ROLE,
      sub_tier: activeSub?.tier,
      sub_status: activeSub?.status,
    };

    return { access_token: this.jwtService.sign(payload) };
  }

  async forgotPassword(input: { email: string }) {}

  async changePassword(input: {
    userId: string;
    oldPassword: string;
    newPassword: string;
  }) {}

  async resetPassword(input: { tokenId: string; newPassword: string }) {}
}
