import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { findLocation, MAX_STATION_MILES } from "./design-location";
import { createMcpServer } from "./mcp";

describe("findLocation", () => {
  it("Fremont, CA has no station of its own: uses the nearest one and says so", () => {
    const r = findLocation("Fremont, CA");
    expect(r.loc?.id).toBe("KNUQ");
    expect(r.nearest?.miles).toBeLessThan(15);
    expect(r.nearest?.note).toMatch(/^Fremont, CA → using .+ \(KNUQ\), \d+ mi$/);
  });

  it("Orinda, CA resolves to a nearby station", () => {
    const r = findLocation("orinda ca");
    expect(r.loc?.state).toBe("CA");
    expect(r.nearest?.miles).toBeLessThanOrEqual(MAX_STATION_MILES);
    expect(r.nearest?.note).toContain("Orinda, CA → using ");
    expect(["KCCR", "KOAK", "KHWD", "KLVK", "KSFO"]).toContain(r.loc?.id);
  });

  it("an exact city match is unchanged and has no nearest-station note", () => {
    const r = findLocation("Hayward, CA");
    expect(r.loc?.id).toBe("KHWD");
    expect(r.nearest).toBeUndefined();
  });

  it("an airport code is unchanged", () => {
    expect(findLocation("KDEN")).toEqual({ loc: expect.objectContaining({ id: "KDEN" }) });
    expect(findLocation("khwd").loc?.id).toBe("KHWD");
  });

  it("a nonsense location still has no match", () => {
    expect(findLocation("Nowhereville, ZZ").loc).toBeUndefined();
    expect(findLocation("Zzyzx Qwerty, CA").loc).toBeUndefined();
    expect(findLocation("Qwerty Asdf").loc).toBeUndefined();
  });

  it("does not guess when the nearest station is farther than the limit", () => {
    expect(findLocation("Arctic, AK").loc).toBeUndefined(); // about 110 mi from any station
  });
});

describe("evaluate_design location", () => {
  async function call(location: string) {
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test", version: "1" });
    await Promise.all([createMcpServer().connect(a), client.connect(b)]);
    return client.callTool({ name: "evaluate_design", arguments: { outdoorUnit: "MXZ-SM48NL", indoorUnits: [{ indoorUnit: "SVZ-AP30NL" }, { indoorUnit: "SVZ-AP24NL" }], location } });
  }
  const body = (r: Awaited<ReturnType<typeof call>>) => (r.content as { text: string }[])[0].text;

  it("reports the station used for Fremont, CA", async () => {
    const r = await call("Fremont, CA");
    expect(r.isError).toBeFalsy();
    const dc = JSON.parse(body(r)).designConditions;
    expect(dc.location).toContain("KNUQ");
    expect(dc.locationMatch).toMatch(/^Fremont, CA → using .+ \(KNUQ\), \d+ mi$/);
  });

  it("still errors for a nonsense location", async () => {
    const r = await call("Nowhereville, ZZ");
    expect(r.isError).toBe(true);
    expect(body(r)).toContain('No design location matches "Nowhereville, ZZ"');
  });
});
