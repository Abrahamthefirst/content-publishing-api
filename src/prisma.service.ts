import { Injectable } from "@nestjs/common";
import { db } from "./prisma/db";

/** The `tx` handle passed to `db.transaction(async (tx) => ...)`. */
export type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

@Injectable()
export class PrismaService {
  readonly db = db;

  readonly entities = db.orm.public;


}
