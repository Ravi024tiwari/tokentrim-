import { describe, expect, it } from "vitest";
import { MODEL_CATALOG, PROVIDERS } from "@/lib/catalog";
import type { ProviderId } from "@/lib/catalog";

describe("model catalog integrity", () => {
  const requiredProviders: ProviderId[] = [
    "openai",
    "anthropic",
    "google",
    "mistral",
    "deepseek",
    "groq",
  ];

  it("includes flagship, mid_tier, and smallest models for all 6 providers", () => {
    for (const provider of requiredProviders) {
      expect(PROVIDERS[provider]).toBeDefined();
      const models = MODEL_CATALOG.filter((m) => m.provider === provider);
      expect(models.length).toBeGreaterThanOrEqual(3);
      const tiers = new Set(models.map((m) => m.tier));
      expect(tiers.has("flagship")).toBe(true);
      expect(tiers.has("mid_tier")).toBe(true);
      expect(tiers.has("smallest")).toBe(true);
    }
  });

  it("has valid pricing, sources, and caching invariants for every model", () => {
    for (const model of MODEL_CATALOG) {
      expect(model.inputPricePer1M).toBeGreaterThan(0);
      expect(model.outputPricePer1M).toBeGreaterThan(0);
      expect(model.pricingUrl.startsWith("https://")).toBe(true);
      expect(model.evidenceUrl.startsWith("https://")).toBe(true);
      expect(model.verifiedAt).toBe("2026-12-19");

      if (model.caching.supported) {
        expect(model.caching.readPricePer1M).not.toBeNull();
        expect(model.caching.readPricePer1M!).toBeLessThan(model.inputPricePer1M);
      } else {
        expect(model.caching.readPricePer1M).toBeNull();
      }
    }
  });
});
