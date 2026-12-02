// ============================================================================
// ARQUIVO: frontend/src/features/aderidos/utils/agruparRifasRecusadas.ts
// ============================================================================
import { GrupoRifasRecusadas, RifaAderido } from "../types/painelAderido";

/**
 * Acumula uma rifa recusada ou com correção pendente no mapa de grupos
 * usando a mesma chave transacional da Tesouraria (1:1 por venda/motivo).
 *
 * @param {Record<string, GrupoRifasRecusadas>} acc - Mapa acumulador indexado pela chave do grupo.
 * @param {RifaAderido} rifa - Bilhete individual pertencente ao aderido.
 * @param {number} [valorPadrao=10] - Valor unitário de fallback quando `valor_pago`/`valor_bruto` não estiverem preenchidos.
 */
export function acumularRifaNoGrupoRecusado(
  acc: Record<string, GrupoRifasRecusadas>,
  rifa: RifaAderido,
  valorPadrao = 10,
): void {
  const dataBase =
    typeof rifa.data_reserva === "string" && rifa.data_reserva
      ? rifa.data_reserva.split("T")[0]
      : "sem-data";

  // A chave espelha a lógica da Tesouraria para garantir integridade 1:1.
  let chaveTransacao = "";

  if (rifa.pix_order_id) {
    chaveTransacao = `pix-${rifa.pix_order_id}`;
  } else if (rifa.comprovante_url) {
    chaveTransacao = `comprovante-${rifa.comprovante_url}`;
  } else if (rifa.comprador_id) {
    chaveTransacao = `comprador-${rifa.comprador_id}`;
  } else {
    const comprador = rifa.comprador_nome || "sem-comprador";
    chaveTransacao = `manual-${comprador}-${dataBase}-${rifa.status}`;
  }

  const chaveGrupo = `${chaveTransacao}-${rifa.motivo_recusa}`;

  if (!acc[chaveGrupo]) {
    acc[chaveGrupo] = {
      comprador: rifa.comprador_nome || "Desconhecido",
      email: rifa.comprador_email || "",
      telefone: rifa.comprador_telefone || "",
      data: rifa.data_reserva || null,
      motivo: rifa.motivo_recusa || "Sem motivo informado",
      bilhetes: [],
      valorTotal: 0,
      comprovanteUrl: rifa.comprovante_url || null,
      ...(rifa.status === "pago" && rifa.correcao_pendente === true
        ? { apenasCorrecaoCadastro: true }
        : {}),
    };
  } else if (!acc[chaveGrupo].comprovanteUrl && rifa.comprovante_url) {
    acc[chaveGrupo].comprovanteUrl = rifa.comprovante_url;
  }

  acc[chaveGrupo].bilhetes.push(rifa.numero);
  acc[chaveGrupo].valorTotal =
    (acc[chaveGrupo].valorTotal || 0) +
    (rifa.valor_pago || rifa.valor_bruto || valorPadrao);
}

/**
 * Agrupa rifas recusadas ou pendentes de correção cadastral em blocos por venda.
 *
 * @param {RifaAderido[]} rifas - Lista de bilhetes do aderido.
 * @returns {GrupoRifasRecusadas[]} Grupos consolidados prontos para exibição na aba de recusadas.
 */
export function agruparRifasRecusadas(
  rifas: RifaAderido[],
): GrupoRifasRecusadas[] {
  const rifasRecusadas = rifas.filter(
    (rifa) => rifa.status === "recusado" || rifa.correcao_pendente === true,
  );

  const grupos: Record<string, GrupoRifasRecusadas> = {};
  for (const rifa of rifasRecusadas) {
    acumularRifaNoGrupoRecusado(grupos, rifa);
  }

  return Object.values(grupos);
}
