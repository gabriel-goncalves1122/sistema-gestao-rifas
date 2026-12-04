import { beforeEach, describe, expect, it, jest } from "@jest/globals";

const mockBilhetesGet = jest.fn<any>();
const mockBilhetesSelect = jest.fn<any>();
const mockBilhetesLimit = jest.fn<any>();
const mockBilhetesWhere = jest.fn<any>();
const mockUsuariosGet = jest.fn<any>();
const mockUsuariosSelect = jest.fn<any>();

jest.mock("firebase-admin", () => {
  const firestoreMock = () => ({
    collection: (nome: string) => {
      if (nome === "bilhetes") {
        return {
          where: mockBilhetesWhere,
        };
      }
      if (nome === "usuarios") {
        return {
          select: mockUsuariosSelect,
          get: mockUsuariosGet,
        };
      }
      return {};
    },
  });

  return {
    firestore: firestoreMock,
  };
});

import { TesourariaRelatorioRepository } from "../../../src/modules/tesouraria/repositories/tesourariaRelatorioRepository";

describe("Repository: TesourariaRelatorioRepository", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    TesourariaRelatorioRepository.limparCacheVendedoresHistorico();

    const queryBilhetes = {
      select: mockBilhetesSelect,
      limit: mockBilhetesLimit,
      get: mockBilhetesGet,
    };

    mockBilhetesWhere.mockReturnValue(queryBilhetes);
    mockBilhetesLimit.mockReturnValue(queryBilhetes);
    mockBilhetesSelect.mockReturnValue({ get: mockBilhetesGet });

    mockUsuariosSelect.mockReturnValue({ get: mockUsuariosGet });
    mockUsuariosGet.mockResolvedValue({ docs: [] });
  });

  it("Deve consultar bilhetes pagos com projeção enxuta e sem truncamento .limit()", async () => {
    mockBilhetesGet.mockResolvedValueOnce({
      docs: [
        {
          id: "08459",
          data: () => ({
            status: "pago",
            vendedor_id: "ADERIDO_1",
            vendedor_nome: "Aderido Teste",
            vendedor_cpf: "11122233344",
            comprador_nome: "Comprador 08459",
          }),
        },
      ],
    });

    const resultado =
      await TesourariaRelatorioRepository.carregarHistoricoComVendedores({
        statusFiltro: "pago",
      });

    expect(mockBilhetesWhere).toHaveBeenCalledWith("status", "==", "pago");
    expect(mockBilhetesLimit).not.toHaveBeenCalled();

    const camposSelecionados = mockBilhetesSelect.mock.calls[0] as string[];
    expect(camposSelecionados).toContain("status");
    expect(camposSelecionados).toContain("vendedor_nome");
    expect(camposSelecionados).not.toContain("analise_ocr");
    expect(camposSelecionados).not.toContain("data_expiracao");
    expect(camposSelecionados).not.toContain("motivo_recusa");

    expect(mockUsuariosGet).not.toHaveBeenCalled();
    expect(resultado.bilhetesDocs).toHaveLength(1);
    expect(resultado.bilhetesDocs[0].id).toBe("08459");
  });

  it("Deve carregar histórico completo de todos os status negociados sem .limit() quando statusFiltro não for informado", async () => {
    mockBilhetesGet.mockResolvedValueOnce({ docs: [] });

    await TesourariaRelatorioRepository.carregarHistoricoComVendedores();

    expect(mockBilhetesWhere).toHaveBeenCalledWith("status", "in", [
      "pago",
      "pendente",
      "reservado",
      "recusado",
    ]);
    expect(mockBilhetesLimit).not.toHaveBeenCalled();

    const camposSelecionados = mockBilhetesSelect.mock.calls[0] as string[];
    expect(camposSelecionados).toContain("motivo_recusa");
    expect(camposSelecionados).toContain("status_pagamento_banco");
  });
});
