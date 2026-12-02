import { parsearMotivosRecusa } from "@/shared/utils/motivosRecusa";

/**
 * Gera uma orientação prática combinada para o aderido corrigir os apontamentos
 * feitos pela Tesouraria, suportando múltiplos motivos elencados.
 *
 * @param {string | null} [motivo] - String bruta contendo um ou mais motivos de recusa.
 * @param {boolean} [apenasCorrecaoCadastro=false] - Indica se o pagamento já foi aprovado.
 * @returns {string} Dica objetiva consolidada sem repetições.
 */
export function obterDicaCorrecaoRecusa(
  motivo?: string | null,
  apenasCorrecaoCadastro = false,
): string {
  const motivos = parsearMotivosRecusa(motivo);
  const textoCombinado = (motivos.length > 0 ? motivos.join(" ") : motivo || "").toLowerCase();

  const dicas: string[] = [];
  const adicionar = (dica: string) => {
    if (!dicas.includes(dica)) dicas.push(dica);
  };

  if (
    !apenasCorrecaoCadastro &&
    /comprovante|pix|imagem|anexo|ileg|valor|diverg|e2e|duplicad|agendad|recebedor|txid/.test(
      textoCombinado,
    )
  ) {
    adicionar("Anexe um novo comprovante Pix nítido e efetivado no valor exato da compra.");
  }

  if (/telefone|whats|celular/.test(textoCombinado)) {
    adicionar("Confira DDD e número do WhatsApp.");
  }

  if (/e-?mail|email/.test(textoCombinado)) {
    adicionar("Informe um e-mail completo e válido.");
  }

  if (/nome|comprador/.test(textoCombinado)) {
    adicionar("Informe o nome completo do comprador, sem abreviações.");
  }

  if (/documento|cpf/.test(textoCombinado)) {
    adicionar("Confira se os dados informados batem com o comprador.");
  }

  if (dicas.length > 0) {
    return dicas.join(" ");
  }

  if (apenasCorrecaoCadastro) {
    return "O pagamento já foi aprovado; revise apenas os dados de contato e reenvie.";
  }

  return "Revise os dados preenchidos e, se necessário, anexe um novo comprovante.";
}
