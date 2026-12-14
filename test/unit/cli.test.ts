import { describe, it, expect, beforeAll } from "vitest";
import { execSync, spawnSync } from "child_process";
import fs from "fs";
import path from "path";

describe("clearsign CLI (bin/clearsign.js)", () => {
  const rootDir = process.cwd();
  const cliPath = path.join(rootDir, "bin", "clearsign.js");
  const sacFixture = JSON.parse(
    fs.readFileSync(
      path.join(rootDir, "test", "fixtures", "sac_transfer.json"),
      "utf8",
    ),
  );

  beforeAll(() => {
    const distEntry = path.join(rootDir, "dist", "index.js");
    if (!fs.existsSync(distEntry)) {
      execSync("npx tsup", { cwd: rootDir, stdio: "pipe" });
    }
  }, 60000);

  it("prints help output and exits with code 0", () => {
    const res = spawnSync("node", [cliPath, "--help"], {
      cwd: rootDir,
      encoding: "utf8",
    });
    expect(res.status).toBe(0);
    expect(res.stdout).toContain("Usage: clearsign [options] <xdr>");
  });

  it("decodes a valid transaction envelope passed as positional argument", () => {
    const res = spawnSync("node", [cliPath, sacFixture.xdr], {
      cwd: rootDir,
      encoding: "utf8",
    });
    expect(res.status).toBe(0);
    expect(res.stdout).toContain(
      "=== Soroban Clear-Sign Preview (Offline) ===",
    );
    expect(res.stdout).toContain("Source     :");
    expect(res.stdout).toContain("Function   : transfer");
  });

  it("outputs machine-readable JSON when --json is supplied", () => {
    const res = spawnSync(
      "node",
      [cliPath, "--json", "--policy", sacFixture.xdr],
      {
        cwd: rootDir,
        encoding: "utf8",
      },
    );
    expect(res.status).toBe(0);
    const parsed = JSON.parse(res.stdout);
    expect(parsed.mode).toBe("offline");
    expect(parsed.invocation.functionName).toBe("transfer");
    expect(parsed.envelope.operations).toHaveLength(1);
  });

  it("accepts XDR piped via stdin", () => {
    const res = spawnSync("node", [cliPath, "--json"], {
      cwd: rootDir,
      input: sacFixture.xdr,
      encoding: "utf8",
    });
    expect(res.status).toBe(0);
    const parsed = JSON.parse(res.stdout);
    expect(parsed.invocation.functionName).toBe("transfer");
  });

  it("exits with code 1 and prints an error to stderr for malformed XDR", () => {
    const res = spawnSync("node", [cliPath, "not-valid-base64!!!"], {
      cwd: rootDir,
      encoding: "utf8",
    });
    expect(res.status).toBe(1);
    expect(res.stderr).toContain("ENVELOPE_MALFORMED");
  });
});
