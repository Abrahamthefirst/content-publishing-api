import { defineContract } from "@prisma/orm-postgres/contract-builder";
import { CANCELLED } from "node:dns";

export const contract = defineContract({}, ({ field, model, rel }) => {
  const users = model("users", {
    fields: {
      id: field.id.uuidv7String(),
      email: field.text().unique(),
      username: field.text().optional(),
      password: field.text().optional(),
      type: field.text().default("PENDING"),
      createdAt: field.temporal.createdAt(),
      updatedAt: field.temporal.updatedAt(),
    },
  });

  const articles = model("articles", {
    fields: {
      id: field.id.uuidv7String(),
      title: field.text(),
      content: field.text().optional(),
      authorId: field.uuidString(),
      status: field.text().default("DRAFT"),
      createdAt: field.temporal.createdAt(),
      updatedAt: field.temporal.updatedAt(),
    },
  });

  const subscriptions = model("subscriptions", {
    fields: {
      id: field.id.uuidv7String(),
      userId: field.uuidString(),
      tier: field.text(),
      status: field.text(),
      cancelledAt: field.temporal.timestamp(),
      endDate: field.temporal.timestamp(),
      createdAt: field.temporal.createdAt(),
      updatedAt: field.temporal.updatedAt(),
    },
  });

  const payments = model("payments", {
    fields: {
      id: field.id.uuidv7String(),
      userId: field.uuidString(),
      subscriptionId: field.uuidString().optional(),
      reference: field.text().unique(),
      amount: field.int(),
      currency: field.text(),
      channel: field.text(),
      paidAt: field.temporal.timestamp().optional(),
      createdAt: field.temporal.createdAt(),
      updatedAt: field.temporal.updatedAt(),
      status: field.text(),
    },
  });

  const events = model("events", {
    fields: {
      id: field.id.uuidv7String(),
      actorId: field.uuidString(),
      articleId: field.uuidString().optional(),
      event: field.text(),
      status: field.text().optional().default("PENDING"),
      resolvedById: field.uuidString().optional(),
      resolvedAt: field.temporal.timestamp().optional(),
      createdAt: field.temporal.createdAt(),
      updatedAt: field.temporal.updatedAt(),
    },
  });

  return {
    models: {
      users: users.relations({
        posts: rel.hasMany(articles, { by: "authorId" }),
        subscriptions: rel.hasMany(subscriptions, { by: "userId" }),
        payments: rel.hasMany(payments, { by: "userId" }),
        eventsActed: rel.hasMany(events, { by: "actorId" }),
        eventsResolved: rel.hasMany(events, { by: "resolvedById" }),
      }),

      articles: articles.relations({
        author: rel.belongsTo(users, { from: "authorId", to: "id" }),
        events: rel.hasMany(events, { by: "articleId" }),
      }),

      subscriptions: subscriptions.relations({
        user: rel.belongsTo(users, { from: "userId", to: "id" }),
        payments: rel.hasOne(payments, { by: "subscriptionId" }),
      }),

      payments: payments.relations({
        user: rel.belongsTo(users, { from: "userId", to: "id" }),
        subscription: rel.belongsTo(subscriptions, {
          from: "subscriptionId",
          to: "id",
        }),
      }),

      events: events.relations({
        user: rel.belongsTo(users, { from: "actorId", to: "id" }),
        resolvedBy: rel.belongsTo(users, { from: "resolvedById", to: "id" }),
        articles: rel.belongsTo(articles, { from: "articleId", to: "id" }),
      }),
    },
  };
});
