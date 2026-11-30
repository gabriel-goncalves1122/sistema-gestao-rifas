// ARQUIVO: backend/functions/tests/tesouraria/controllers/cancelarCheckoutPixController.spec.ts

import { AuthRequest } from "../../../src/shared/middlewares/authMiddleware";
import { criarReqResTesourariaController } from "../helpers/criarReqResTesourariaController";
import {
  cancelarCheckoutPix,
  cancelarCheckoutPixPorReferencia,
} from "../../../src/modules/tesouraria/controllers/cancelarCheckoutPixController";
import { CancelarCheckoutPixService } from "../../../src/modules/tesouraria/services/cancelarCheckoutPixService";

jest.mock("../../../src/modules/tesouraria/services/cancelarCheckoutPixService");

describe("cancelarCheckoutPixController", () => {
  let req: any;
  let res: any;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => {});

    const contexto = criarReqResTesourariaController();
    req = contexto.req;
    res = contexto.res;
  });

  it("deve retornar 401 se nao houver uid", async () => {
    req.user.uid = undefined;

    await cancelarCheckoutPix(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: "UNAUTHORIZED" });
  });

  it("deve retornar 400 se nao houver id na rota", async () => {
    req.params = {};

    await cancelarCheckoutPix(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "ID do pagamento obrigatório." });
  });

  it("deve retornar 200 ao cancelar com sucesso", async () => {
    req.params = { id: "pag_123" };
    (CancelarCheckoutPixService.executar as jest.Mock).mockResolvedValueOnce(undefined);

    await cancelarCheckoutPix(req, res);

    expect(CancelarCheckoutPixService.executar).toHaveBeenCalledWith({
      uid: "tesouraria_123",
      email: "tesouraria@teste.com",
      role: "tesouraria",
      pagamentoId: "pag_123",
      reterReserva: false,
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ message: "Pagamento cancelado com sucesso." });
  });

  it("deve retornar 404 se pagamento não encontrado", async () => {
    req.params = { id: "pag_123" };
    (CancelarCheckoutPixService.executar as jest.Mock).mockRejectedValueOnce(new Error("PAGAMENTO_NOT_FOUND"));

    await cancelarCheckoutPix(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "Pagamento não encontrado." });
  });

  it("deve retornar 400 se o status for inválido para cancelamento", async () => {
    req.params = { id: "pag_123" };
    (CancelarCheckoutPixService.executar as jest.Mock).mockRejectedValueOnce(new Error("STATUS_INVALIDO_CANCELAMENTO"));

    await cancelarCheckoutPix(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "O status atual não permite cancelamento." });
  });

  it("deve retornar 500 se houver erro desconhecido", async () => {
    req.params = { id: "pag_123" };
    (CancelarCheckoutPixService.executar as jest.Mock).mockRejectedValueOnce(new Error("Erro aleatório"));

    await cancelarCheckoutPix(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Erro ao cancelar o pagamento." });
  });

  it("deve retornar 401 se não tiver permissão para cancelar (UNAUTHORIZED lançado pelo service)", async () => {
    req.params = { id: "pag_123" };
    (CancelarCheckoutPixService.executar as jest.Mock).mockRejectedValueOnce(new Error("UNAUTHORIZED"));

    await cancelarCheckoutPix(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: "Você não tem permissão para cancelar este pagamento." });
  });

  it("deve retornar 409 se o pagamento já estiver aprovado (PAGAMENTO_JA_APROVADO)", async () => {
    req.params = { id: "pag_123" };
    (CancelarCheckoutPixService.executar as jest.Mock).mockRejectedValueOnce(
      new Error("PAGAMENTO_JA_APROVADO"),
    );

    await cancelarCheckoutPix(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: "Este pagamento já foi aprovado e não pode ser cancelado.",
      code: "PAGAMENTO_JA_APROVADO",
    });
  });

  it("cancelarCheckoutPixPorReferencia deve cancelar lote pelo referenceId com sucesso", async () => {
    req.params = { referenceId: "rifas-pix-ref-001" };
    (CancelarCheckoutPixService.executarPorReferencia as jest.Mock).mockResolvedValueOnce(
      undefined,
    );

    await cancelarCheckoutPixPorReferencia(req, res);

    expect(CancelarCheckoutPixService.executarPorReferencia).toHaveBeenCalledWith({
      uid: "tesouraria_123",
      email: "tesouraria@teste.com",
      role: "tesouraria",
      referenceId: "rifas-pix-ref-001",
      reterReserva: false,
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ message: "Reserva cancelada com sucesso." });
  });
});
