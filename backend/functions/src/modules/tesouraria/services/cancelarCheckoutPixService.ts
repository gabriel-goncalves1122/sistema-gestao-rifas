// ============================================================================
// ARQUIVO: backend/functions/src/modules/tesouraria/services/cancelarCheckoutPixService.ts
// ============================================================================

import { CheckoutStrategyFactory } from "../checkout/checkoutStrategyFactory";
import { CheckoutPixRepository } from "../checkout/repositories/checkoutPixRepository";
import { CancelarCheckoutInput } from "../checkout/strategies/baseCheckoutStrategy";
import { notificarAtualizacaoTempoRealTesouraria } from "../helpers/sinalizadorTempoRealHelper";

export class CancelarCheckoutPixService {
  /**
   * Cancela um checkout Pix pendente delegando o fluxo à estratégia OO correspondente
   * ao provedor de pagamento daquela cobrança (Mercado Pago ou Pix Normal/EMV Offline).
   *
   * @param {CancelarCheckoutInput} params - Contexto autenticado e ID do pagamento.
   * @returns {Promise<void>}
   * @throws {Error} `"UNAUTHORIZED"`, `"PAGAMENTO_NOT_FOUND"`, `"PAGAMENTO_JA_APROVADO"` ou `"STATUS_INVALIDO_CANCELAMENTO"`.
   * @transactional Executa a liberação dos bilhetes e atualização do pagamento atomicamente.
   */
  static async executar(params: CancelarCheckoutInput): Promise<void> {
    if (!params.uid || !params.pagamentoId) {
      throw new Error("UNAUTHORIZED");
    }

    const repository = new CheckoutPixRepository();
    const pagamento = await repository.buscarPagamentoPorId(params.pagamentoId);

    if (!pagamento) {
      throw new Error("PAGAMENTO_NOT_FOUND");
    }

    const strategy = CheckoutStrategyFactory.obterPorPagamento(pagamento, repository);
    await strategy.cancelarCheckout(params, pagamento);
    await notificarAtualizacaoTempoRealTesouraria("cancelar_checkout_pix");
  }

  /**
   * Cancela um checkout Pix pendente localizando-o pelo `reference_id` gravado nos bilhetes,
   * permitindo destravar reservas presas quando o cliente perdeu o ID local do pagamento.
   *
   * @param {Omit<CancelarCheckoutInput, "pagamentoId"> & { referenceId: string }} params - Contexto autenticado e `reference_id` do lote.
   * @returns {Promise<void>}
   * @throws {Error} `"UNAUTHORIZED"`, `"PAGAMENTO_NOT_FOUND"`, `"PAGAMENTO_JA_APROVADO"` ou `"STATUS_INVALIDO_CANCELAMENTO"`.
   * @transactional Executa a liberação dos bilhetes e atualização do pagamento atomicamente.
   */
  static async executarPorReferencia(
    params: Omit<CancelarCheckoutInput, "pagamentoId"> & { referenceId: string },
  ): Promise<void> {
    if (!params.uid || !params.referenceId) {
      throw new Error("UNAUTHORIZED");
    }

    const repository = new CheckoutPixRepository();
    const pagamento = await repository.buscarPagamentoPorReferenceId(params.referenceId);

    if (!pagamento) {
      throw new Error("PAGAMENTO_NOT_FOUND");
    }

    const strategy = CheckoutStrategyFactory.obterPorPagamento(pagamento, repository);
    await strategy.cancelarCheckout(
      {
        uid: params.uid,
        email: params.email,
        role: params.role,
        pagamentoId: pagamento.id,
        reterReserva: params.reterReserva,
      },
      pagamento,
    );
    await notificarAtualizacaoTempoRealTesouraria("cancelar_checkout_pix");
  }
}
