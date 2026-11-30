// ============================================================================
// ARQUIVO: frontend/src/shared/utils/cacheInvalidation.ts
// ============================================================================
import type { QueryClient } from "@tanstack/react-query";

/**
 * Invalida de forma cruzada todas as queries de Tesouraria (`["tesouraria"]`)
 * e do painel do Aderido (`["aderidos"]`), garantindo que qualquer aprovação,
 * recusa, conciliação ou correção de pagamento reflita imediatamente entre abas
 * e módulos mesmo quando alternados logo após a ação.
 *
 * @param {QueryClient} queryClient - Instância ativa do TanStack Query.
 * @returns {Promise<void>} Promessa concluída após disparar as invalidações em paralelo.
 */
export async function invalidarCachesTesourariaEAderido(
  queryClient: Pick<QueryClient, "invalidateQueries">,
): Promise<void> {
  if (typeof queryClient?.invalidateQueries !== "function") {
    return;
  }

  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["tesouraria"] }),
    queryClient.invalidateQueries({ queryKey: ["aderidos"] }),
  ]);
}
