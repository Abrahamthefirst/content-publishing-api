import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma.service";
import type { USER_ROLE } from "../users/types/user.types";
import { parseUuid } from "../../utils/uuid";
import { Entity } from "../../entities/entities";
import { withEntity } from "../../errors/prisma-entity";

@Injectable()
export class UserRepository {
  constructor(private prisma: PrismaService) {}

  async create(input: {
    email: string;
    username: string;
    password: string;
    type?: USER_ROLE;
  }) {

    console.log("Create type")
    return withEntity(Entity.User, () =>
      this.prisma.entities.users.create({
        ...input,
        type: input.type,
      }),
    );
  }

  async getById(id: string) {
    try {
      const user = await this.prisma.entities.users
        .select("id", "email", "username", "type")
        .include("subscriptions", (s) =>
          s
            .where({ status: "ACTIVE" })
            .where((s) => s.endDate.gt(new Date()))
            .select("tier", "status", "endDate")
            .orderBy((s) => s.endDate.desc())
            .take(1),
        )
        .first({
          id: parseUuid(id),
        });

      return user;
    } catch (error) {
      throw error;
    }
  }

  async getByEmail(email: string) {
    try {
      const user = await this.prisma.entities.users
        .select("id", "email", "username", "type", "password")
        .include("subscriptions", (s) =>
          s
            .where({ status: "ACTIVE" })
            .where((s) => s.endDate.gt(new Date()))
            .select("tier", "status", "endDate")
            .orderBy((s) => s.endDate.desc())
            .take(1),
        )
        .first({
          email,
        });

      return user;
    } catch (error) {
      throw error;
    }
  }

  async updateRole(id: string, role: USER_ROLE) {
    return withEntity(Entity.User, () =>
      this.prisma.entities.users
        .where({ id: parseUuid(id) })
        .update({ type: role }),
    );
  }
  async updateUser(id: string, input: { username?: string; type?: USER_ROLE }) {
    return withEntity(Entity.User, () =>
      this.prisma.entities.users
        .where({ id: parseUuid(id) })
        .update({ ...input }),
    );
  }

  async deleteById(id: string) {
    return withEntity(Entity.User, () =>
      this.prisma.entities.users.where({ id: parseUuid(id) }).delete(),
    );
  }
}
