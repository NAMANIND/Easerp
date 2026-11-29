import { Created, route } from "@/server/http/route";
import { createCategoryBody, listCategoriesQuery } from "@/server/modules/money/schemas";
import { createCategory, listCategories } from "@/server/modules/money/categories.service";

/** GET /api/v1/categories?sort=position|usage&active= — "usage" puts the business's most-used first. */
export const GET = route({
  auth: "tenant",
  permission: "money:view",
  query: listCategoriesQuery,
  handler: ({ ctx, query }) => listCategories(ctx, query),
});

/** POST /api/v1/categories { name, parentId?, position? } */
export const POST = route({
  auth: "tenant", idempotent: true,
  permission: "settings:edit",
  body: createCategoryBody,
  handler: async ({ ctx, body }) => new Created(await createCategory(ctx, body)),
});
