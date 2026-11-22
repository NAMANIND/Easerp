/**
 * Who may open which part of the app. One table used by the desktop sidebar, the mobile tab bar and the page guard,
 * so a person never sees a link, tab or page they cannot use. The server still enforces every rule; this is only the UI.
 * Longest matching prefix wins. A path with no rule is open to everyone signed in.
 */
const RULES: Array<[prefix: string, permissions: string[]]> = [
  ["/payroll", ["payroll:view"]],
  ["/payroll/mark", ["payroll:attendance"]],
  ["/payroll/workers/new", ["payroll:rates"]],
  ["/billing/customers/new", ["billing:challan"]],
  ["/billing/challans/new", ["billing:challan"]],
  ["/billing/bills/new", ["billing:bill"]],
  ["/money/move", ["money:transfer"]],
  ["/billing", ["billing:view"]],
  ["/money", ["money:view"]],
  ["/summary", ["reports:org"]],
  ["/settings/team", ["users:manage"]],
  ["/settings/roles", ["users:manage"]],
  ["/settings/firms", ["users:manage"]],
  ...["business", "billing", "items", "sites", "payroll", "accounts", "categories", "link-types"].map((x): [string, string[]] => [`/settings/${x}`, ["settings:edit"]]),
];

const NO_RULE: string[] = [];

/** Permissions needed for a path (any one is enough). Empty means no restriction. */
export function permissionsFor(path: string): string[] {
  let best = "";
  let found = NO_RULE;
  for (const [prefix, perms] of RULES) {
    if ((path === prefix || path.startsWith(prefix + "/")) && prefix.length > best.length) { best = prefix; found = perms; }
  }
  return found;
}

export function canOpen(path: string, can: (p: string) => boolean): boolean {
  const perms = permissionsFor(path);
  return perms.length === 0 || perms.some(can);
}

/** Can this person create anything from the "New entry" button? */
export const canMakeEntry = (can: (p: string) => boolean) => ["money:add", "money:receive", "money:transfer"].some(can);
