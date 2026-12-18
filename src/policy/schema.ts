import type { ArgumentConstraint, BulwarkPolicy, PolicyAction, ToolPolicyRule } from "../types.js";

export class PolicyValidationError extends Error {
  constructor(message: string) {
    super(`Invalid Bulwark policy (fail-closed): ${message}`);
    this.name = "PolicyValidationError";
  }
}

const VALID_ACTIONS = new Set<PolicyAction>(["allow", "deny", "require_approval"]);
const VALID_TYPES = new Set(["string", "number", "boolean", "object", "array"]);

function validateConstraint(toolName: string, argName: string, raw: unknown): ArgumentConstraint {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new PolicyValidationError(`Tool "${toolName}" argument "${argName}" constraint must be an object.`);
  }
  const c = raw as Record<string, unknown>;
  const constraint: ArgumentConstraint = {};

  if (c.type !== undefined) {
    if (typeof c.type !== "string" || !VALID_TYPES.has(c.type)) {
      throw new PolicyValidationError(`Tool "${toolName}" argument "${argName}" has invalid type "${String(c.type)}".`);
    }
    constraint.type = c.type as ArgumentConstraint["type"];
  }

  if (c.required !== undefined) {
    if (typeof c.required !== "boolean") {
      throw new PolicyValidationError(`Tool "${toolName}" argument "${argName}" required must be boolean.`);
    }
    constraint.required = c.required;
  }

  if (c.pattern !== undefined) {
    if (typeof c.pattern !== "string") {
      throw new PolicyValidationError(`Tool "${toolName}" argument "${argName}" pattern must be a string.`);
    }
    try {
      new RegExp(c.pattern);
    } catch {
      throw new PolicyValidationError(`Tool "${toolName}" argument "${argName}" has invalid regex "${c.pattern}".`);
    }
    constraint.pattern = c.pattern;
  }

  if (c.enum !== undefined) {
    if (!Array.isArray(c.enum) || c.enum.length === 0) {
      throw new PolicyValidationError(`Tool "${toolName}" argument "${argName}" enum must be a non-empty array.`);
    }
    constraint.enum = c.enum as Array<string | number | boolean>;
  }

  for (const numField of ["minLength", "maxLength", "minimum", "maximum"] as const) {
    if (c[numField] !== undefined) {
      if (typeof c[numField] !== "number" || Number.isNaN(c[numField])) {
        throw new PolicyValidationError(`Tool "${toolName}" argument "${argName}" ${numField} must be a number.`);
      }
      constraint[numField] = c[numField] as number;
    }
  }

  return constraint;
}

export function validatePolicy(raw: unknown): BulwarkPolicy {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new PolicyValidationError("Root policy must be an object.");
  }

  const obj = raw as Record<string, unknown>;
  if (typeof obj.version !== "string" || obj.version.trim().length === 0) {
    throw new PolicyValidationError("Policy must specify a non-empty string 'version'.");
  }

  if (obj.defaultAction !== "deny") {
    throw new PolicyValidationError("Policy 'defaultAction' must be strictly 'deny' (deny-by-default).");
  }

  if (typeof obj.tools !== "object" || obj.tools === null || Array.isArray(obj.tools)) {
    throw new PolicyValidationError("Policy must include a 'tools' map.");
  }

  const tools: Record<string, ToolPolicyRule> = {};
  for (const [toolName, rawRule] of Object.entries(obj.tools as Record<string, unknown>)) {
    if (!toolName.trim()) {
      throw new PolicyValidationError("Tool name cannot be empty.");
    }
    if (typeof rawRule !== "object" || rawRule === null || Array.isArray(rawRule)) {
      throw new PolicyValidationError(`Rule for tool "${toolName}" must be an object.`);
    }
    const r = rawRule as Record<string, unknown>;
    if (typeof r.action !== "string" || !VALID_ACTIONS.has(r.action as PolicyAction)) {
      throw new PolicyValidationError(`Tool "${toolName}" has invalid action "${String(r.action)}".`);
    }
    if (r.sensitive !== undefined && typeof r.sensitive !== "boolean") {
      throw new PolicyValidationError(`Tool "${toolName}" field 'sensitive' must be boolean.`);
    }

    const rule: ToolPolicyRule = {
      action: r.action as PolicyAction,
      sensitive: Boolean(r.sensitive)
    };

    if (r.arguments !== undefined) {
      if (typeof r.arguments !== "object" || r.arguments === null || Array.isArray(r.arguments)) {
        throw new PolicyValidationError(`Tool "${toolName}" field 'arguments' must be an object.`);
      }
      const args: Record<string, ArgumentConstraint> = {};
      for (const [argName, argVal] of Object.entries(r.arguments as Record<string, unknown>)) {
        args[argName] = validateConstraint(toolName, argName, argVal);
      }
      rule.arguments = args;
    }

    tools[toolName] = rule;
  }

  return {
    version: obj.version,
    defaultAction: "deny",
    tools
  };
}
