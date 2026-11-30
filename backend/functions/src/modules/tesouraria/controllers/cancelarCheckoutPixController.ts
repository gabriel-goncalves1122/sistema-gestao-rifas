import { Response } from "express";

import { AuthRequest } from "../../../shared/middlewares/authMiddleware";
import { CancelarCheckoutPixService } from "../services/cancelarCheckoutPixService";

/**
 * Mapeia erros de domínio do cancelamento de checkout Pix para respostas HTTP padronizadas.
 *
 * @param {Response} res - Objeto de resposta Express.
 * @param {any} error - Erro capturado durante o cancelamento.
 * @returns {Response} Resposta HTTP com status e mensagem adequados.
 */
function tratarErroCancelamentoCheckoutPix(res: Response, error: any): Response {
  if (error.message === "UNAUTHORIZED") {
    return res.status(401).json({ error: "Você não tem permissão para cancelar este pagamento." });
  }

  if (error.message === "PAGAMENTO_NOT_FOUND") {
    return res.status(404).json({ error: "Pagamento não encontrado." });
  }

  if (error.message === "PAGAMENTO_JA_APROVADO") {
    return res.status(409).json({
      error: "Este pagamento já foi aprovado e não pode ser cancelado.",
      code: "PAGAMENTO_JA_APROVADO",
    });
  }

  if (error.message === "STATUS_INVALIDO_CANCELAMENTO") {
    return res.status(400).json({ error: "O status atual não permite cancelamento." });
  }

  console.error("[CancelarCheckoutPixController] Erro:", error);
  console.error("[CancelarCheckoutPixController] Stack:", error.stack);
  return res.status(500).json({ error: "Erro ao cancelar o pagamento." });
}

export async function cancelarCheckoutPix(req: AuthRequest, res: Response) {
  try {
    const uid = req.user?.uid;
    if (!uid) {
      return res.status(401).json({ error: "UNAUTHORIZED" });
    }

    const id = String(req.params.id || "");
    if (!id) {
      return res.status(400).json({ error: "ID do pagamento obrigatório." });
    }

    const email = req.user?.email || "";
    const role = req.user?.role || "";
    const reterReserva = Boolean(req.body?.reterReserva);

    await CancelarCheckoutPixService.executar({ uid, email, role, pagamentoId: id, reterReserva });

    return res.status(200).json({ message: "Pagamento cancelado com sucesso." });
  } catch (error: any) {
    return tratarErroCancelamentoCheckoutPix(res, error);
  }
}

/**
 * Cancela uma reserva/pagamento Pix pendente utilizando o `reference_id` do lote de bilhetes.
 *
 * @param {AuthRequest} req - Requisição autenticada contendo `params.referenceId`.
 * @param {Response} res - Resposta HTTP.
 * @returns {Promise<Response>}
 */
export async function cancelarCheckoutPixPorReferencia(req: AuthRequest, res: Response) {
  try {
    const uid = req.user?.uid;
    if (!uid) {
      return res.status(401).json({ error: "UNAUTHORIZED" });
    }

    const referenceId = String(req.params.referenceId || "").trim();
    if (!referenceId) {
      return res.status(400).json({ error: "Referência da reserva obrigatória." });
    }

    const email = req.user?.email || "";
    const role = req.user?.role || "";
    const reterReserva = Boolean(req.body?.reterReserva);

    await CancelarCheckoutPixService.executarPorReferencia({
      uid,
      email,
      role,
      referenceId,
      reterReserva,
    });

    return res.status(200).json({ message: "Reserva cancelada com sucesso." });
  } catch (error: any) {
    return tratarErroCancelamentoCheckoutPix(res, error);
  }
}
