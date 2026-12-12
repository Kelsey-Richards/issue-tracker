import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/admin/access";

// All the available permissions in our Issue Tracker
export const statement = {
  ...defaultStatements,
  issue: ["create", "classify", "close", "assign", "delete", "summarize"],
  comment: ["create", "deleteAny"],
  testCase: ["create", "setResult"],
  timeLog: ["create"],
  vote: ["view", "create", "deleteOwn", "deleteAny"],
} as const;

export const ac = createAccessControl(statement);

// Each role only gets the permissions it needs
export const roles = {
  developer: ac.newRole({
    issue: ["create", "summarize"],
    comment: ["create"],
    timeLog: ["create"],
    vote: ["view", "create", "deleteOwn"],
  }),

  businessAnalyst: ac.newRole({
    issue: ["create", "classify", "close", "assign", "summarize"],
    comment: ["create"],
    vote: ["view", "create", "deleteOwn"],
  }),

  qualityAnalyst: ac.newRole({
    issue: ["create", "summarize"],
    comment: ["create"],
    testCase: ["create", "setResult"],
    vote: ["view", "create", "deleteOwn"],
  }),

  productManager: ac.newRole({
    issue: ["create", "assign", "summarize"],
    comment: ["create"],
    vote: ["view", "create", "deleteOwn"],
  }),

  technicalManager: ac.newRole({
    issue: ["create", "assign", "delete", "summarize"],
    comment: ["create"],
    user: ["set-role"],
    vote: ["view", "create", "deleteOwn", "deleteAny"],
  }),
};

export type RoleName = keyof typeof roles;
export const roleNames = Object.keys(roles) as [RoleName, ...RoleName[]];

// Roles that can be assigned to an issue
export const assignableRoles = [
  "developer",
  "businessAnalyst",
  "qualityAnalyst",
] as const satisfies readonly RoleName[];
