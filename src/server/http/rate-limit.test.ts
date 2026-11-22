import { describe, expect, it } from "vitest";
import { AppError } from "./errors";
import { createSlidingWindowLimiter } from "./rate-limit";

const mk = () => {
  let t = 1_000_000;
  const limiter = createSlidingWindowLimiter({ max: 5, windowMs: 15 * 60_000, now: () => t });
  return { limiter, advance: (ms: number) => (t += ms) };
};

describe("sliding window limiter", () => {
  it("allows 5 failures, then blocks with RATE_LIMITED", () => {
    const { limiter } = mk();
    for (let i = 0; i < 5; i++) { limiter.assertAllowed("a|1"); limiter.recordFailure("a|1"); }
    expect(() => limiter.assertAllowed("a|1")).toThrowError(AppError);
    try { limiter.assertAllowed("a|1"); } catch (e) { expect((e as AppError).code).toBe("RATE_LIMITED"); expect((e as AppError).status).toBe(429); expect((e as AppError).message).toMatch(/wait \d+ minute/); }
  });
  it("is per key", () => {
    const { limiter } = mk();
    for (let i = 0; i < 5; i++) limiter.recordFailure("a|1");
    expect(() => limiter.assertAllowed("a|2")).not.toThrow();
    expect(() => limiter.assertAllowed("b|1")).not.toThrow();
  });
  it("lets attempts through again once the window has passed", () => {
    const { limiter, advance } = mk();
    for (let i = 0; i < 5; i++) limiter.recordFailure("k");
    expect(() => limiter.assertAllowed("k")).toThrow();
    advance(15 * 60_000 + 1);
    expect(() => limiter.assertAllowed("k")).not.toThrow();
  });
  it("slides: old failures drop off one at a time", () => {
    const { limiter, advance } = mk();
    for (let i = 0; i < 5; i++) { limiter.recordFailure("k"); advance(60_000); }
    // failures were at t, t+1m ... t+4m and we are now at t+5m. Move to just past t+15m: only the first has expired.
    expect(() => limiter.assertAllowed("k")).toThrow();
    advance(10 * 60_000 + 1);
    expect(() => limiter.assertAllowed("k")).not.toThrow(); // 4 left in the window: one more attempt is allowed
    limiter.recordFailure("k");
    expect(() => limiter.assertAllowed("k")).toThrow(); // and now it is full again
  });
  it("reset clears the count (successful sign-in)", () => {
    const { limiter } = mk();
    for (let i = 0; i < 4; i++) limiter.recordFailure("k");
    limiter.reset("k");
    for (let i = 0; i < 4; i++) limiter.recordFailure("k");
    expect(() => limiter.assertAllowed("k")).not.toThrow();
  });
});
