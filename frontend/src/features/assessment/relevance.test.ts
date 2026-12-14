import { describe, expect, it } from "vitest";

import { showsAppointments, showsSubscription } from "@/features/assessment/catalog";

describe("conditional questions", () => {
  it("asks about appointments only for visit-based industries", () => {
    expect(showsAppointments("beauty_salon")).toBe(true);
    expect(showsAppointments("fitness_studio")).toBe(true);
    expect(showsAppointments("medical_clinic")).toBe(true);
    expect(showsAppointments("education")).toBe(true);
    expect(showsAppointments("restaurant_cafe")).toBe(false);
    expect(showsAppointments("ecommerce")).toBe(false);
  });

  it("asks about subscriptions for subscription, mixed, and subscription businesses", () => {
    expect(showsSubscription("subscription", "other")).toBe(true);
    expect(showsSubscription("mixed", "retail")).toBe(true);
    expect(showsSubscription("service", "subscription_business")).toBe(true);
    expect(showsSubscription("service", "beauty_salon")).toBe(false);
  });
});
