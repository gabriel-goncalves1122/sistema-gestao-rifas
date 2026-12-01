import React from "react";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  onSnapshotCallbacks: [] as Array<() => void>,
  unsubscribe: vi.fn(),
  doc: vi.fn((_db: unknown, colecao: string, id: string) => ({ colecao, id })),
}));

vi.mock("@/shared/config/firebase", () => ({
  db: {},
}));

vi.mock("firebase/firestore", () => ({
  doc: mocks.doc,
  onSnapshot: vi.fn((_ref: unknown, onNext: () => void) => {
    mocks.onSnapshotCallbacks.push(onNext);
    return mocks.unsubscribe;
  }),
}));

import { useTesourariaRealtimeSync } from "@/features/tesouraria/hooks/useTesourariaRealtimeSync";

describe("Hook: useTesourariaRealtimeSync", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mocks.onSnapshotCallbacks.length = 0;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("Deve ignorar snapshot inicial e invalidar caches de tesouraria e aderidos quando houver atualização", () => {
    const queryClient = new QueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { unmount } = renderHook(() => useTesourariaRealtimeSync(true), { wrapper });

    expect(mocks.doc).toHaveBeenCalledWith({}, "configuracoes", "tesouraria_sync");
    expect(mocks.onSnapshotCallbacks).toHaveLength(1);

    // Primeiro snapshot (inicial) não dispara refetch redundante
    act(() => {
      mocks.onSnapshotCallbacks[0]();
      vi.advanceTimersByTime(400);
    });
    expect(invalidateSpy).not.toHaveBeenCalled();

    // Atualização real no documento marcador dispara invalidação com debounce
    act(() => {
      mocks.onSnapshotCallbacks[0]();
      vi.advanceTimersByTime(4050);
    });

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["tesouraria"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["aderidos"] });

    unmount();
    expect(mocks.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("Não deve registrar listener quando desabilitado", () => {
    const queryClient = new QueryClient();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    renderHook(() => useTesourariaRealtimeSync(false), { wrapper });
    expect(mocks.onSnapshotCallbacks).toHaveLength(0);
  });
});
