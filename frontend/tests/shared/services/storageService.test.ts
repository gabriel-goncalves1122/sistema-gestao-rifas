// ============================================================================
// ARQUIVO: frontend/tests/shared/services/storageService.test.ts
// ============================================================================
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ref: vi.fn((_storage: unknown, path: string) => ({ fullPath: path })),
  uploadBytes: vi.fn(),
  getDownloadURL: vi.fn(),
}));

vi.mock("@/shared/config/firebase", () => ({
  storage: {},
}));

vi.mock("firebase/storage", () => ({
  ref: mocks.ref,
  uploadBytes: mocks.uploadBytes,
  getDownloadURL: mocks.getDownloadURL,
}));

import { storageService } from "@/shared/services/storageService";

describe("storageService.uploadComprovante", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.uploadBytes.mockImplementation(async (storageRef: { fullPath: string }) => ({
      ref: { fullPath: storageRef.fullPath },
    }));
  });

  it("deve resolver contentType image/jpeg para comprovante mobile sem file.type", async () => {
    const fileSemTipo = new File([new Uint8Array(120)], "recibo pix.jpg", {
      type: "",
    });

    const caminho = await storageService.uploadComprovante(fileSemTipo);

    expect(caminho).toMatch(/^comprovantes\/\d+_recibo_pix\.jpg$/);
    expect(mocks.uploadBytes).toHaveBeenCalledWith(
      expect.objectContaining({ fullPath: expect.any(String) }),
      fileSemTipo,
      expect.objectContaining({
        contentType: "image/jpeg",
      }),
    );
  });

  it("deve bloquear upload com erro explícito antes do Storage quando MIME e extensão forem inválidos", async () => {
    const fileInvalido = new File([new Uint8Array(120)], "dados.exe", {
      type: "application/octet-stream",
    });

    await expect(
      storageService.uploadComprovante(fileInvalido, "application/octet-stream"),
    ).rejects.toThrow("STORAGE_TIPO_ARQUIVO_INVALIDO");

    expect(mocks.uploadBytes).not.toHaveBeenCalled();
  });
});
