// ============================================================================
// ARQUIVO: frontend/src/shared/utils/motivosRecusa.ts
// ============================================================================

/**
 * Motivos rápidos padronizados disponíveis na Tesouraria para elencar
 * múltiplas razões de recusa em vendas Pix ou por comprovante.
 */
export const MOTIVOS_RECUSA_PADRAO: readonly string[] = [
  "Comprovante já usado em outra compra (E2E duplicado)",
  "Valor transferido diverge do pedido",
  "Comprovante ilegível, cortado ou sem dados do Pix",
  "Pix agendado (não efetivado)",
  "Recebedor não é a conta da comissão",
  "Comprovante não pertence a esta venda (TXID divergente)",
  "Nome ou telefone do comprador incorreto/incompleto",
] as const;

/**
 * Compila uma lista de motivos selecionados e uma observação livre opcional
 * em uma string única separada por quebras de linha, eliminando duplicatas
 * e espaços excedentes para persistência em `motivo_recusa`.
 *
 * @param {string[]} selecionados - Motivos rápidos marcados na interface.
 * @param {string} [observacaoLivre] - Complemento textual ou motivo customizado digitado.
 * @returns {string} Texto consolidado pronto para envio ao backend.
 */
export function compilarMotivosRecusa(
  selecionados: string[],
  observacaoLivre = "",
): string {
  const itensUnicos: string[] = [];
  const vistos = new Set<string>();

  const adicionar = (valor: string) => {
    const limpo = valor.trim();
    if (!limpo) return;
    const chave = limpo.toLowerCase();
    if (vistos.has(chave)) return;
    vistos.add(chave);
    itensUnicos.push(limpo);
  };

  selecionados.forEach(adicionar);

  observacaoLivre
    .split(/\r?\n/)
    .map((linha) => linha.replace(/^[•\-*]\s*/, ""))
    .forEach(adicionar);

  return itensUnicos.join("\n");
}

/**
 * Converte uma string de `motivo_recusa` (única ou com múltiplos motivos
 * separados por quebra de linha, `;` ou `•`) em uma lista limpa para exibição.
 *
 * @param {string | null | undefined} motivoBruto - Texto armazenado no bilhete/pagamento.
 * @returns {string[]} Lista ordenada de motivos individuais sem duplicatas.
 */
export function parsearMotivosRecusa(motivoBruto?: string | null): string[] {
  const texto = String(motivoBruto || "").trim();
  if (!texto) return [];

  const partes = texto
    .split(/\r?\n|•|;/)
    .map((item) => item.replace(/^[-*]\s*/, "").trim())
    .filter(Boolean);

  const unicos: string[] = [];
  const vistos = new Set<string>();
  for (const parte of partes) {
    const chave = parte.toLowerCase();
    if (!vistos.has(chave)) {
      vistos.add(chave);
      unicos.push(parte);
    }
  }

  return unicos;
}
