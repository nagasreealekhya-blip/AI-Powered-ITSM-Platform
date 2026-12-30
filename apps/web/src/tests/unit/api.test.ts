import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { api } from "@/lib/api";

declare const global: any;

const originalFetch = global.fetch;

beforeEach(() => {
  global.fetch = originalFetch;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("api client", () => {
  it("GET request returns parsed JSON", async () => {
    const mockData = { id: "1", name: "Test" };
    vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockData), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    ) as any;

    const result = await api.get<{ id: string; name: string }>("/test");
    expect(result).toEqual(mockData);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it("POST request sends JSON body", async () => {
    const mockData = { success: true };
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockData), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    ) as any;

    const result = await api.post<{ success: boolean }>("/test", {
      name: "test",
    });
    expect(result).toEqual(mockData);
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "test" }),
        credentials: "include",
      }),
    );
  });

  it("throws ApiError on non-ok response", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }),
    ) as any;

    await expect(api.get("/missing")).rejects.toMatchObject({
      status: 404,
      message: "Not found",
    });
  });

  it("PATCH request sends JSON body", async () => {
    const mockData = { updated: true };
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockData), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    ) as any;

    const result = await api.patch<{ updated: boolean }>("/test/1", {
      name: "updated",
    });
    expect(result).toEqual(mockData);
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ name: "updated" }),
      }),
    );
  });

  it("DELETE request", async () => {
    const mockData = { success: true };
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify(mockData), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    ) as any;

    const result = await api.delete<{ success: boolean }>("/test/1");
    expect(result).toEqual(mockData);
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ method: "DELETE" }),
    );
  });
});
