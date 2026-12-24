import { describe, expect, it } from "vitest";
import { sanitizePublicLabel } from "@/lib/utils";
import { evaluateBudgetReservationMath } from "@/lib/security/budget";
import { runCostAudit } from "@/lib/engine/optimizer";
import { SAMPLE_WORKLOADS } from "@/lib/engine/sample";

describe("Security, budget enforcement, and public report privacy", () => {
  it("19. strips emails, URLs, and phone numbers from public workload labels", () => {
    const cleaned = sanitizePublicLabel(
      "Support bot for founder@acme.io https://acme.io/secret 415-555-0199",
    );
    expect(cleaned).not.toContain("founder@acme.io");
    expect(cleaned).not.toContain("https://acme.io");
    expect(cleaned).not.toContain("415-555-0199");
    expect(cleaned).toContain("[redacted]");
  });

  it("20. rejects daily LLM budget reservations once the $5/day cap would be exceeded", () => {
    const within = evaluateBudgetReservationMath(4.99, 0.0, 0.005, 5.0);
    expect(within.allowed).toBe(true);
    expect(within.nextReserved).toBeCloseTo(4.995, 6);

    const exceeded = evaluateBudgetReservationMath(4.995, 0.0, 0.01, 5.0);
    expect(exceeded.allowed).toBe(false);
    expect(exceeded.nextReserved).toBeCloseTo(4.995, 6);
  });

  it("21. simulates serialized concurrent budget reservations never exceeding the cap", () => {
    let reserved = 0;
    const actual = 0;
    const limit = 0.05;
    let allowedCount = 0;

    // 100 concurrent-style attempts of $0.003 each -> at most 16 allowed (16 * 0.003 = 0.048 <= 0.05)
    for (let i = 0; i < 100; i++) {
      const attempt = evaluateBudgetReservationMath(reserved, actual, 0.003, limit);
      if (attempt.allowed) {
        reserved = attempt.nextReserved;
        allowedCount++;
      }
    }

    expect(allowedCount).toBe(16);
    expect(reserved).toBeLessThanOrEqual(limit);
  });

  it("22. excludes private lead fields (email, companyName, role) from generated audit payloads", () => {
    const report = runCostAudit(SAMPLE_WORKLOADS);
    const serialized = JSON.stringify(report).toLowerCase();
    expect(serialized).not.toContain("\"email\"");
    expect(serialized).not.toContain("companyname");
    expect(serialized).not.toContain("company_name");
  });
});
