import { describe, expect, it } from "vitest";
import { csvCell, duration, elapsed, initials, relative } from "@/lib/format";

describe("csvCell", () => {
  it("neutralises spreadsheet formula injection in strings", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("+cmd")).toBe("'+cmd");
    expect(csvCell("-2+3")).toBe("'-2+3");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
  });
  it("leaves real numbers alone (including negatives)", () => {
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(42)).toBe("42");
  });
  it("renders null as empty and quotes commas, quotes and newlines", () => {
    expect(csvCell(null)).toBe("");
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
  });
});

describe("time formatting", () => {
  it("formats durations", () => {
    expect(duration(null)).toBe("—");
    expect(duration(45)).toBe("45s");
    expect(duration(65)).toBe("1m 05s");
  });
  it("formats elapsed time", () => {
    expect(elapsed(61_000)).toBe("1m 01s");
    expect(elapsed(3_660_000)).toBe("1h 1m");
    expect(elapsed(-5)).toBe("0m 00s");
  });
  it("formats relative time", () => {
    const now = Date.parse("2026-01-01T12:00:00Z");
    expect(relative(null, now)).toBe("Never");
    expect(relative("2026-01-01T11:59:55Z", now)).toBe("Just now");
    expect(relative("2026-01-01T11:59:30Z", now)).toBe("30s ago");
    expect(relative("2026-01-01T11:30:00Z", now)).toBe("30 min ago");
    expect(relative("2025-12-30T12:00:00Z", now)).toBe("2d ago");
  });
  it("builds initials", () => {
    expect(initials("Layla Hassan")).toBe("LH");
    expect(initials("ahmed")).toBe("A");
  });
});
