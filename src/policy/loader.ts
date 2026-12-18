import { readFileSync } from "node:fs";
import type { BulwarkPolicy } from "../types.js";
import { PolicyValidationError, validatePolicy } from "./schema.js";

function parseScalar(raw: string): unknown {
  const v = raw.trim();
  if (v === "true") return true;
  if (v === "false") return false;
  if (v === "null") return null;
  if (/^-?\d+(?:\.\d+)?$/.test(v)) return Number(v);
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1);
  }
  if (v.startsWith("[") && v.endsWith("]")) {
    const inner = v.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(",").map((item) => parseScalar(item));
  }
  return v;
}

/**
 * Minimal zero-dependency YAML subset parser for Bulwark policy files.
 * Supports nested mappings, inline arrays, numbers, booleans, and quoted strings.
 */
export function parseSimpleYaml(yamlText: string): Record<string, unknown> {
  const lines = yamlText
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+#.*$/, ""))
    .filter((line) => line.trim().length > 0 && !line.trim().startsWith("#"));

  const root: Record<string, unknown> = {};
  const stack: Array<{ indent: number; target: Record<string, unknown> }> = [
    { indent: -1, target: root }
  ];

  for (const line of lines) {
    const indent = line.search(/\S/);
    const trimmed = line.trim();
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx === -1) {
      throw new PolicyValidationError(`Malformed YAML line: "${trimmed}"`);
    }

    const key = trimmed.slice(0, colonIdx).trim();
    const rest = trimmed.slice(colonIdx + 1).trim();

    while (stack.length > 1 && stack[stack.length - 1]!.indent >= indent) {
      stack.pop();
    }

    const parent = stack[stack.length - 1]!.target;
    if (rest.length === 0) {
      const child: Record<string, unknown> = {};
      parent[key] = child;
      stack.push({ indent, target: child });
    } else {
      parent[key] = parseScalar(rest);
    }
  }

  return root;
}

export function loadPolicyFromString(content: string, format: "json" | "yaml" = "json"): BulwarkPolicy {
  try {
    const parsed = format === "yaml" ? parseSimpleYaml(content) : JSON.parse(content);
    return validatePolicy(parsed);
  } catch (err) {
    if (err instanceof PolicyValidationError) throw err;
    throw new PolicyValidationError(err instanceof Error ? err.message : String(err));
  }
}

export function loadPolicyFromFile(filePath: string): BulwarkPolicy {
  const content = readFileSync(filePath, "utf8");
  const format = filePath.endsWith(".yaml") || filePath.endsWith(".yml") ? "yaml" : "json";
  return loadPolicyFromString(content, format);
}
