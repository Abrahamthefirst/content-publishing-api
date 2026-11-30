import {
  defineContract,
  enumType,
  member,
} from "@prisma/orm-postgres/contract-builder";

// Domain enums: stored as text, enforced by a CHECK constraint. Keep these in
// sync with the app-side lists (src/prisma/enums.test.ts checks this).
const text = { codecId: "pg/text@1", nativeType: "text" } as const;

const UserRole = enumType(
  "user_role",
  text,
  member("USER", "USER"),
  member("ADMIN", "ADMIN"),
  member("AUTHOR", "AUTHOR"),
);

const ArticleStatus = enumType(
  "article_status",
  text,
  member("DRAFTED", "DRAFTED"),
  member("PENDING_REVIEW", "PENDING_REVIEW"),
  member("PUBLISHED", "PUBLISHED"),
  member("REJECTED", "REJECTED"),
  member("RESUBMITTED", "RESUBMITTED"),
  member("ARCHIVED", "ARCHIVED"),
);

const ArticleEvent = enumType(
  "article_event",
  text,
  member("DRAFT_ARTICLE", "DRAFT_ARTICLE"),
  member("SUBMIT_ARTICLE", "SUBMIT_ARTICLE"),
  member("REVIEW_ARTICLE", "REVIEW_ARTICLE"),
  member("PUBLISH_ARTICLE", "PUBLISH_ARTICLE"),
  member("REJECT_ARTICLE", "REJECT_ARTICLE"),
  member("RESUBMIT_ARTICLE", "RESUBMIT_ARTICLE"),
  member("ARCHIVE_ARTICLE", "ARCHIVE_ARTICLE"),
);

const EventStatus = enumType(
  "event_status",
  text,
  member("PENDING", "PENDING"),
  member("RESOLVED", "RESOLVED"),
  member("REJECTED", "REJECTED"),
);

const SubscriptionTier = enumType(
  "subscription_tier",
  text,
  member("STARTER", "STARTER"),
  member("PRO", "PRO"),
  member("ELITE", "ELITE"),
);

const SubscriptionStatus = enumType(
  "subscription_status",
  text,
  member("PENDING", "PENDING"),
  member("ACTIVE", "ACTIVE"),
  member("CANCELLED", "CANCELLED"),
  member("EXPIRED", "EXPIRED"),
);

// Mirrors Paystack's transaction statuses verbatim, so webhook/verify
// responses can be stored without mapping.
const PaymentStatus = enumType(
  "payment_status",
  text,
  member("PENDING", "pending"),
  member("ONGOING", "ongoing"),
  member("PROCESSING", "processing"),
  member("QUEUED", "queued"),
  member("SUCCESS", "success"),
  member("FAILED", "failed"),
  member("ABANDONED", "abandoned"),
  member("REVERSED", "reversed"),
);

export const contract = defineContract({}, ({ field, model, rel }) => {
  const users = model("users", {
    fields: {
      id: field.id.uuidv7String(),
      email: field.text().unique(),
      username: field.text().optional(),
      password: field.text().optional(),
      type: field.namedType(UserRole).default("USER"),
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
      status: field.namedType(ArticleStatus).default("DRAFTED"),
      createdAt: field.temporal.createdAt(),
      updatedAt: field.temporal.updatedAt(),
    },
  });

  const saved = model("saved", {
    fields: {
      id: field.id.uuidv7String(),
      userId: field.uuidString(),
      articleId: field.uuidString(),

      createdAt: field.temporal.createdAt(),
    },
  });

  const payoutAccounts = model("payout_accounts", {
    fields: {
      id: field.id.uuidv7String(),
      userId: field.uuidString().unique(),
      recipientCode: field.text(),
      bankCode: field.text(),
      bankName: field.text(),
      accountName: field.text().optional(),
      accountNumberLast4: field.text(),
      createdAt: field.temporal.createdAt(),
      updatedAt: field.temporal.updatedAt(),
    },
  });

  // Threaded responses. parentId null = responds to the article; otherwise a
  // reply to that response. articleId is set on every row (replies included)
  // so a whole thread loads in one query. Deletes are soft (deletedAt) so a
  // removed response doesn't take its replies with it.
  const responses = model("responses", {
    fields: {
      id: field.id.uuidv7String(),
      articleId: field.uuidString(),
      userId: field.uuidString(),
      parentId: field.uuidString().optional(),
      content: field.text(),
      deletedAt: field.temporal.timestamp().optional(),
      createdAt: field.temporal.createdAt(),
      updatedAt: field.temporal.updatedAt(),
    },
  }).sql(({ cols, constraints }) => ({
    // Thread loads: where articleId = ? order by createdAt. FK indexes on
    // userId/parentId are added automatically.
    indexes: [constraints.index([cols.articleId, cols.createdAt])],
  }));

  // One row per article + device: the unique constraint is what makes a view
  // "unique". The leading articleId column also serves per-article counts.
  const articleViews = model("article_views", {
    fields: {
      id: field.id.uuidv7String(),
      articleId: field.uuidString(),
      deviceId: field.uuidString(),
      createdAt: field.temporal.createdAt(),
    },
  }).attributes(({ fields, constraints }) => ({
    uniques: [constraints.unique([fields.articleId, fields.deviceId])],
  }));

  const subscriptions = model("subscriptions", {
    fields: {
      id: field.id.uuidv7String(),
      userId: field.uuidString(),
      tier: field.namedType(SubscriptionTier),
      status: field.namedType(SubscriptionStatus).default("PENDING"),
      cancelledAt: field.temporal.timestamp().optional(),
      // Billing period: [startDate, endDate). Renewals step calendar months
      // from billingAnchor, clamped to month end (see billing-period.ts).
      // All null while PENDING.
      billingAnchor: field.temporal.timestamp().optional(),
      startDate: field.temporal.timestamp().optional(),
      endDate: field.temporal.timestamp().optional(),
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

      authorization_url: field.text().optional(),
      access_code: field.text().optional(),
      amount: field.int(),
      currency: field.text(),
      gatewayFees: field.int().optional(),

      // make the purpose field an enum, starting with subscription
      purpose: field.text(),
      // Paystack-defined and open-ended, so left as free text.
      channel: field.text().optional(),
      paidAt: field.temporal.timestamp().optional(),
      createdAt: field.temporal.createdAt(),
      updatedAt: field.temporal.updatedAt(),
      status: field.namedType(PaymentStatus).default("pending"),
    },
  });

  const events = model("events", {
    fields: {
      id: field.id.uuidv7String(),
      actorId: field.uuidString(),
      articleId: field.uuidString().optional(),
      event: field.namedType(ArticleEvent),
      reason: field.text(),
      status: field.namedType(EventStatus).optional().default("PENDING"),
      resolvedById: field.uuidString().optional(),
      resolvedAt: field.temporal.timestamp().optional(),
      createdAt: field.temporal.createdAt(),
      updatedAt: field.temporal.updatedAt(),
    },
  });

  return {
    enums: {
      user_role: UserRole,
      article_status: ArticleStatus,
      article_event: ArticleEvent,
      event_status: EventStatus,
      subscription_tier: SubscriptionTier,
      subscription_status: SubscriptionStatus,
      payment_status: PaymentStatus,
    },
    models: {
      users: users.relations({
        posts: rel.hasMany(articles, { by: "authorId" }),
        subscriptions: rel.hasMany(subscriptions, { by: "userId" }),
        saved: rel.hasMany(saved, { by: "userId" }),
        responses: rel.hasMany(responses, { by: "userId" }),
        payoutAccount: rel.hasOne(payoutAccounts, { by: "userId" }),
        payments: rel.hasMany(payments, { by: "userId" }),
        eventsActed: rel.hasMany(events, { by: "actorId" }),
        eventsResolved: rel.hasMany(events, { by: "resolvedById" }),
      }),

      articles: articles.relations({
        author: rel
          .belongsTo(users, { from: "authorId", to: "id" })
          .sql({ fk: { onDelete: "cascade" } }),
        saved: rel.hasMany(saved, { by: "articleId" }),
        responses: rel.hasMany(responses, { by: "articleId" }),

        events: rel.hasMany(events, { by: "articleId" }),
        views: rel.hasMany(articleViews, { by: "articleId" }),
      }),

      saved: saved
        .relations({
          user: rel.belongsTo(users, { from: "userId", to: "id" }),
          article: rel.belongsTo(articles, { from: "articleId", to: "id" }),
        })
        .attributes(({ fields, constraints }) => ({
          uniques: [constraints.unique([fields.userId, fields.articleId])],
        })),

      responses: responses.relations({
        article: rel
          .belongsTo(articles, { from: "articleId", to: "id" })
          // (articleId, createdAt) index above already covers this FK.
          .sql({ fk: { onDelete: "cascade", index: false } }),
        user: rel
          .belongsTo(users, { from: "userId", to: "id" })
          .sql({ fk: { onDelete: "cascade" } }),
        parent: rel
          .belongsTo(responses, { from: "parentId", to: "id" })
          .sql({ fk: { onDelete: "cascade" } }),
        replies: rel.hasMany(responses, { by: "parentId" }),
      }),

      payout_accounts: payoutAccounts.relations({
        user: rel
          .belongsTo(users, { from: "userId", to: "id" })
          // userId is unique, which already indexes it.
          .sql({ fk: { onDelete: "cascade", index: false } }),
      }),

      article_views: articleViews.relations({
        article: rel
          .belongsTo(articles, { from: "articleId", to: "id" })
          .sql({ fk: { onDelete: "cascade" } }),
      }),

      subscriptions: subscriptions.relations({
        user: rel
          .belongsTo(users, { from: "userId", to: "id" })
          .sql({ fk: { onDelete: "cascade" } }),
        payments: rel.hasMany(payments, { by: "subscriptionId" }),
      }),

      payments: payments.relations({
        user: rel
          .belongsTo(users, { from: "userId", to: "id" })
          .sql({ fk: { onDelete: "cascade" } }),
        subscription: rel
          .belongsTo(subscriptions, { from: "subscriptionId", to: "id" })
          .sql({ fk: { onDelete: "setNull" } }),
      }),

      events: events.relations({
        user: rel
          .belongsTo(users, { from: "actorId", to: "id" })
          .sql({ fk: { onDelete: "cascade" } }),
        resolvedBy: rel
          .belongsTo(users, { from: "resolvedById", to: "id" })
          .sql({ fk: { onDelete: "setNull" } }),
        articles: rel
          .belongsTo(articles, { from: "articleId", to: "id" })
          .sql({ fk: { onDelete: "cascade" } }),
      }),
    },
  };
});
