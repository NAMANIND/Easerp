import { route } from "@/server/http/route";
import { updateCategoryBody } from "@/server/modules/money/schemas";
import { updateCategory } from "@/server/modules/money/categories.service";

/** PATCH /api/v1/categories/:id { name?, parentId?, position?, active? } — system categories are protected. */
export const PATCH = route({
  auth: "tenant",
  permission: "settings:edit",
  body: updateCategoryBody,
  handler: ({ ctx, body, params }) => updateCategory(ctx, params.id!, body),
});
