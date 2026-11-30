// ============================================================================
// ARQUIVO: backend/functions/tests/tesouraria/helpers/sinalizadorTempoRealHelper.spec.ts
// ============================================================================
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

const mockSet = jest.fn<any>();
const mockDoc = jest.fn<any>();
const mockCollection = jest.fn<any>();

jest.mock("firebase-admin", () => ({
  firestore: jest.fn(() => ({
    collection: mockCollection,
  })),
}));

import { notificarAtualizacaoTempoRealTesouraria } from "../../../src/modules/tesouraria/helpers/sinalizadorTempoRealHelper";

describe("Helper: sinalizadorTempoRealHelper", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSet.mockResolvedValue(undefined);
    mockDoc.mockReturnValue({ set: mockSet });
    mockCollection.mockReturnValue({ doc: mockDoc });
  });

  it("Deve gravar marcador de sincronização em configuracoes/tesouraria_sync com merge", async () => {
    await notificarAtualizacaoTempoRealTesouraria("aceitar_pix");

    expect(mockCollection).toHaveBeenCalledWith("configuracoes");
    expect(mockDoc).toHaveBeenCalledWith("tesouraria_sync");
    expect(mockSet).toHaveBeenCalledWith(
      expect.objectContaining({
        ultima_origem: "aceitar_pix",
        atualizado_em_ms: expect.any(Number),
        nonce: expect.any(String),
      }),
      { merge: true },
    );
  });

  it("Não deve lançar erro caso a gravação no Firestore falhe ou mock esteja incompleto", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockSet.mockRejectedValueOnce(new Error("Firestore indisponível"));

    await expect(
      notificarAtualizacaoTempoRealTesouraria("ocr_concluido"),
    ).resolves.toBeUndefined();

    mockCollection.mockReturnValueOnce({});
    await expect(
      notificarAtualizacaoTempoRealTesouraria("mock_parcial"),
    ).resolves.toBeUndefined();

    warnSpy.mockRestore();
  });
});
