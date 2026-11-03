import { Injectable, NotFoundException } from "@nestjs/common";
import { UserRepository } from "../repositories/user.repository";

@Injectable()
export class UserService {
  constructor(private userRepository: UserRepository) {}

  async getById(id: string) {
    const user = await this.userRepository.getById(id);

    return user;
  }

  /**
   * Deletes the user and, via ON DELETE CASCADE FKs, their articles,
   * subscriptions, payments and events. Events they resolved are kept
   * with resolvedById set to NULL.
   */
  async deleteUserDataByEmail(email: string) {
    const user = await this.userRepository.getByEmail(email);
    if (!user) {
      throw new NotFoundException("User not found");
    }

    await this.userRepository.deleteById(user.id);
    return { id: user.id, email: user.email };
  }
}
