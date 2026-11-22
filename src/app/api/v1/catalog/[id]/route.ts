import { route } from "@/server/http/route";
import { updateCatalogItem } from "@/server/modules/billing/catalog";
import { updateCatalogBody } from "@/server/modules/billing/schemas";

/** PATCH /api/v1/catalog/:id — edit, or set active:false to retire an item. */
export const PATCH = route({
  auth: "tenant",
  permission: "billing:bill",
  body: updateCatalogBody,
  handler: ({ ctx, body, params }) => updateCatalogItem(ctx, params.id!, body),
});
