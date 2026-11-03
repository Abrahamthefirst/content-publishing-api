import { test } from "node:test";
import assert from "node:assert/strict";
import contract from "./contract.json" with { type: "json" };
import { USER_ROLE_LIST } from "../modules/users/types/user.types";
import {
  ARTICLE_EVENT_LIST,
  ARTICLE_STATUS_LIST,
} from "../modules/article/types/article.types";
import { EVENT_STATUS_LIST } from "../modules/event/types/event.types";
import {
  SUBSCRIPTION_STATUS_LIST,
  SUBSCRIPTION_TIER_LIST,
} from "../modules/subscription/utils/subscription.utils";
import { PAYMENT_STATUS_LIST } from "../modules/payment/types/payment.types";

// The DB enforces these via CHECK constraints; the app validates input against
// its own lists. If they drift, valid requests fail at insert time.
const appLists: Record<string, readonly string[]> = {
  user_role: USER_ROLE_LIST,
  article_status: ARTICLE_STATUS_LIST,
  article_event: ARTICLE_EVENT_LIST,
  event_status: EVENT_STATUS_LIST,
  subscription_tier: SUBSCRIPTION_TIER_LIST,
  subscription_status: SUBSCRIPTION_STATUS_LIST,
  payment_status: PAYMENT_STATUS_LIST,
};

const dbEnums = contract.domain.namespaces.public.enum as Record<
  string,
  { members: { value: string }[] }
>;

test("every contract enum has a matching app-side list", () => {
  assert.deepEqual(Object.keys(dbEnums).sort(), Object.keys(appLists).sort());
});

for (const [name, values] of Object.entries(appLists)) {
  test(`${name}: app values match the contract`, () => {
    const dbValues = dbEnums[name]!.members.map((m) => m.value);
    assert.deepEqual([...values].sort(), [...dbValues].sort());
  });
}
