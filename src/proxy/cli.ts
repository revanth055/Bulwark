import path from "node:path";
import { createBulwark, loadPolicyFromFile } from "../index.js";
import { createBulwarkProxyServer } from "./server.js";

const policyPath = process.env.BULWARK_POLICY ?? path.resolve("policies/default.policy.json");
const upstreamUrl = process.env.BULWARK_UPSTREAM ?? "http://127.0.0.1:11434";
const port = Number(process.env.BULWARK_PORT ?? 8787);

const policy = loadPolicyFromFile(policyPath);
const bulwark = createBulwark({ policy });
const server = createBulwarkProxyServer({ bulwark, upstreamUrl, port });

server.listen(port, () => {
  console.log(`[bulwark] proxy listening on http://127.0.0.1:${port}`);
  console.log(`[bulwark] policy=${policyPath} upstream=${upstreamUrl}`);
});
