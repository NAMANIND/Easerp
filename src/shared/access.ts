/**
 * Who may open which part of the app. One table used by the desktop sidebar, the mobile tab bar and the page guard,
 * so a person never sees a link, tab or page they cannot use. The server still enforces every rule; this is only the UI.
 * Longest matching prefix wins. A path with no rule is open to everyone signed in.
 */
const RULES: Array<[prefix: string, permissions: string[]]> = [
  ["/payroll", ["payroll:view"]],
  ["/payroll/mark", ["payroll:attendance"]],
  ["/payroll/attendance", ["payroll:attendance"]],
  ["/payroll/workers/new", ["payroll:rates"]],
  ["/billing/customers/new", ["billing:challan"]],
  ["/billing/challans/new", ["billing:challan"]],
  ["/billing/bills/new", ["billing:bill"]],
  ["/billing/bills/*/edit", ["billing:bill"]],
  ["/money/move", ["money:transfer"]],
  ["/billing", ["billing:view"]],
  ["/money", ["money:view"]],
  ["/dashboard", ["reports:org"]],
  ["/settings/team", ["users:manage"]],
  ["/settings/roles", ["users:manage"]],
  ["/settings/firms", ["users:manage"]],
  ...["business", "billing", "items", "sites", "payroll", "accounts", "categories", "link-types"].map((x): [string, string[]] => [`/settings/${x}`, ["settings:edit"]]),
];

const NO_RULE: string[] = [];

/** Does `path` fall under `prefix`? A `*` in the prefix stands for any one segment. */
const under = (path: string, prefix: string) => {
  const a = path.split("/"), b = prefix.split("/");
  return a.length >= b.length && b.every((seg, i) => seg === "*" || seg === a[i]);
};

/** Permissions needed for a path (any one is enough). Empty means no restriction. */
export function permissionsFor(path: string): string[] {
  let best = -1;
  let found = NO_RULE;
  for (const [prefix, perms] of RULES) {
    const depth = prefix.split("/").length;
    if (under(path, prefix) && depth > best) { best = depth; found = perms; }
  }
  return found;
}

export function canOpen(path: string, can: (p: string) => boolean): boolean {
  const perms = permissionsFor(path);
  return perms.length === 0 || perms.some(can);
}

/**
 * What the "New entry" form may offer this person. Each choice maps to the permission the server checks for it, so the
 * form never shows something that would only be refused when saved.
 */
export function entryAbilities(can: (p: string) => boolean) {
  const expense = can("money:add");
  const advance = can("payroll:advance");
  const wages = can("payroll:pay");
  const fundIn = can("money:receive");
  const customerPayment = can("billing:payment");
  const out = expense || advance || wages;
  const money = fundIn || customerPayment;
  return { expense, advance, wages, workerPay: advance || wages, fundIn, customerPayment, out, in: money, any: out || money, undo: can("money:void") };
}

/** Can this person create anything from the "New entry" button? */
export const canMakeEntry = (can: (p: string) => boolean) => entryAbilities(can).any;
