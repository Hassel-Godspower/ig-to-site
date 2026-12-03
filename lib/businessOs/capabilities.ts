import type { BosCapability, BosRole } from "./types";

const ROLE_CAPS: Record<BosRole, BosCapability[]> = {
  owner: [
    "workspace.read",
    "workspace.admin",
    "crm.read",
    "crm.write",
    "tasks.read",
    "tasks.write",
    "automation.read",
    "automation.publish",
    "communications.read",
    "analytics.read",
  ],
  admin: [
    "workspace.read",
    "workspace.admin",
    "crm.read",
    "crm.write",
    "tasks.read",
    "tasks.write",
    "automation.read",
    "automation.publish",
    "communications.read",
    "analytics.read",
  ],
  manager: [
    "workspace.read",
    "crm.read",
    "crm.write",
    "tasks.read",
    "tasks.write",
    "automation.read",
    "communications.read",
    "analytics.read",
  ],
  sales: ["workspace.read", "crm.read", "crm.write", "tasks.read", "tasks.write"],
  editor: ["workspace.read", "crm.read", "tasks.read"],
  support: [
    "workspace.read",
    "crm.read",
    "tasks.read",
    "tasks.write",
    "communications.read",
  ],
  analyst: ["workspace.read", "crm.read", "tasks.read", "analytics.read"],
};

export function hasCapability(role: BosRole, capability: BosCapability): boolean {
  return ROLE_CAPS[role]?.includes(capability) ?? false;
}

export class BosAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}
