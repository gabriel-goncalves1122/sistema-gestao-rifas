import { fetchAPI } from "@/shared/services/api";
import { RelatorioVendasAderido } from "../types/painelAderido";

interface DadosCompradorRifa {
  nome: string;
  telefone: string;
  email: string;
}

interface DadosCorrigirDadosRifas extends DadosCompradorRifa {
  numerosRifas: string[];
  comprovanteUrl?: string;
  hashComprovante?: string | null;
}

interface ResultadoMinhasRifas {
  bilhetes?: unknown[];
}

export const aderidoRifaService = {
  /**
   * Busca a lista de todos os bilhetes de rifa alocados para o aderido logado.
   *
   * @returns {Promise<unknown[]>} Array de bilhetes do vendedor.
   */
  async buscarMinhasRifas() {
    const resultado = (await fetchAPI(
      "/rifas/minhas-rifas",
    )) as ResultadoMinhasRifas;

    return resultado.bilhetes || [];
  },

  /**
   * Envia correções cadastrais (nome, telefone, email) e, opcionalmente, novo comprovante
   * para bilhetes recusados ou pendentes de correção.
   *
   * @param {DadosCorrigirDadosRifas} dados - Números das rifas, dados atualizados e comprovante opcional.
   * @returns {Promise<boolean>} Retorna true caso a operação seja concluída.
   */
  async corrigirDadosRifasRecusadas({
    numerosRifas,
    nome,
    telefone,
    email,
    comprovanteUrl,
    hashComprovante,
  }: DadosCorrigirDadosRifas) {
    await fetchAPI("/rifas/corrigir-dados", "POST", {
      numerosRifas,
      nome,
      telefone,
      email,
      ...(comprovanteUrl ? { comprovanteUrl } : {}),
      ...(comprovanteUrl && hashComprovante ? { hashComprovante } : {}),
    });

    return true;
  },

  /**
   * Cancela em definitivo uma venda recusada pela tesouraria, liberando as rifas de volta para o inventário disponível.
   *
   * @param {string[]} numerosRifas - Lista com os números das rifas recusadas para desistência.
   * @returns {Promise<boolean>} Retorna true se a liberação for concluída com sucesso.
   */
  async desistirRifasRecusadas(numerosRifas: string[]): Promise<boolean> {
    await fetchAPI("/rifas/desistir", "POST", {
      numerosRifas,
    });

    return true;
  },

  /**
   * Obtém o relatório consolidado de vendas de rifas do aderido autenticado.
   *
   * @returns {Promise<RelatorioVendasAderido>} Dados completos de estatísticas e bilhetes vendidos.
   */
  async obterMeuRelatorioVendas(): Promise<RelatorioVendasAderido> {
    return (await fetchAPI("/rifas/meu-relatorio")) as RelatorioVendasAderido;
  },
};
