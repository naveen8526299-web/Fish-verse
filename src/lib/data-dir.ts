import os from "node:os";
import path from "node:path";

/**
 * Resolves a writable data directory across local dev and serverless hosts.
 * Serverless runtimes (Vercel, Netlify, AWS Lambda) mount `process.cwd()` read-only,
 * so JSON state and uploaded media must use `os.tmpdir()`.
 */
export function getDataPath(...segments: string[]): string {
  const isServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY
  );
  const baseDir = isServerless
    ? path.join(os.tmpdir(), "fishverse-data")
    : path.join(process.cwd(), ".data");
  return path.join(baseDir, ...segments);
}
