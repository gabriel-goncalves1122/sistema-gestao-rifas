// ============================================================================
// ARQUIVO: frontend/src/features/tesouraria/utils/auditoriaComprasFiltrosUtils.ts
// ============================================================================
import { normalizarTexto, somenteNumeros } from "@/shared/utils/formatadores";
import {
  AuditoriaComprasFiltros,
  FiltroOrigemAuditoria,
  StatusAuditoriaCompras,
  TransacaoTesouraria,
} from "../types/auditoriaCompras";

/**
 * Opções de filtro rápido por status na barra de auditoria de compras.
 */
export const STATUS_FILTROS_AUDITORIA_COMPRAS: Array<{
  label: string;
  value: StatusAuditoriaCompras;
}> = [
  { label: "Todas", value: "todas" },
  { label: "Pagas", value: "pago" },
  { label: "Pendentes", value: "pendente" },
  { label: "Recusadas", value: "recusado" },
];

/**
 * Opções de filtro rápido por canal de pagamento na barra de auditoria de compras.
 */
export const ORIGEM_FILTROS_AUDITORIA_COMPRAS: Array<{
  label: string;
  value: FiltroOrigemAuditoria;
}> = [
  { label: "Todas", value: "TODAS" },
  { label: "Pix", value: "PIX" },
  { label: "Comprovante", value: "COMPROVANTE" },
];

/**
 * Estado inicial padrão dos filtros da auditoria de compras.
 */
export const FILTROS_AUDITORIA_COMPRAS_VAZIOS: AuditoriaComprasFiltros = {
  busca: "",
  status: "todas",
  origem: "TODAS",
  somenteCorrecaoPendente: false,
  somenteBilheteExato: false,
  dataInicio: "",
  dataFim: "",
};

/**
 * Converte uma data em string ISO ou timestamp para o formato aceito por inputs HTML5 (`YYYY-MM-DD`)
 * no fuso horário de Brasília (`America/Sao_Paulo`), evitando divergência de dia em UTC à noite.
 *
 * @param {string | null} [data] - String da data original.
 * @returns {string} String no formato 'YYYY-MM-DD' ou vazio se inválida.
 */
export function dataParaInputAuditoria(data?: string | null): string {
  if (!data || data === "-") return "";

  const dataConvertida = new Date(data);

  if (Number.isNaN(dataConvertida.getTime())) return "";

  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(dataConvertida);
  } catch {
    const ano = dataConvertida.getFullYear();
    const mes = String(dataConvertida.getMonth() + 1).padStart(2, "0");
    const dia = String(dataConvertida.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
  }
}

/**
 * Retorna o rótulo legível em português correspondente ao status da compra.
 *
 * @param {string} status - Chave do status ('pago', 'pendente', 'recusado', 'disponivel').
 * @returns {string} Rótulo formatado para exibição.
 */
export function statusLabelAuditoria(status: string): string {
  const labels: Record<string, string> = {
    pago: "Pago",
    pendente: "Pendente",
    recusado: "Recusado",
    disponivel: "Disponível",
  };

  return labels[normalizarTexto(status)] || status || "N/A";
}

/**
 * Retorna o rótulo legível para o canal de origem do pagamento.
 *
 * @param {string} [origem] - Chave da origem ('PIX', 'COMPROVANTE').
 * @returns {string} 'Pix' ou 'Comprovante'.
 */
export function origemLabelAuditoria(origem?: string): string {
  const normalizada = String(origem || "").toUpperCase();
  if (normalizada === "PIX") return "Pix";
  return "Comprovante";
}

/**
 * Avalia se a data de reserva de uma compra está dentro do período selecionado (dataInicio e dataFim).
 *
 * @param {TransacaoTesouraria} compra - Transação de compra avaliada.
 * @param {string} dataInicio - Data inicial no formato 'YYYY-MM-DD'.
 * @param {string} dataFim - Data final no formato 'YYYY-MM-DD'.
 * @returns {boolean} `true` se estiver dentro do intervalo.
 */
function compraPassaPeriodo(
  compra: TransacaoTesouraria,
  dataInicio: string,
  dataFim: string,
): boolean {
  const dataCompra = dataParaInputAuditoria(compra.dataReserva);

  if (!dataCompra) return !dataInicio && !dataFim;
  if (dataInicio && dataCompra < dataInicio) return false;
  if (dataFim && dataCompra > dataFim) return false;

  return true;
}

/**
 * Avalia se o canal de origem da compra coincide com o filtro selecionado.
 *
 * @param {TransacaoTesouraria} compra - Transação de compra.
 * @param {FiltroOrigemAuditoria} [origemFiltro] - Filtro de canal ('TODAS', 'PIX', 'COMPROVANTE').
 * @returns {boolean} `true` se atender ao filtro.
 */
function compraPassaOrigem(
  compra: TransacaoTesouraria,
  origemFiltro?: FiltroOrigemAuditoria,
): boolean {
  if (!origemFiltro || origemFiltro === "TODAS") return true;
  const origemCompra = (compra.origem || "COMPROVANTE").toUpperCase();
  return origemCompra === origemFiltro;
}

/**
 * Avalia se o filtro de correção cadastral pendente é satisfeito.
 *
 * @param {TransacaoTesouraria} compra - Transação de compra.
 * @param {boolean} [somenteCorrecao] - Flag de filtro ativo.
 * @returns {boolean} `true` se passar pelo filtro.
 */
function compraPassaCorrecaoPendente(
  compra: TransacaoTesouraria,
  somenteCorrecao?: boolean,
): boolean {
  if (!somenteCorrecao) return true;
  return Boolean(compra.correcaoPendente);
}

/**
 * Verifica se a compra possui algum bilhete cujo número coincide exatamente com o termo numérico buscado.
 *
 * @param {TransacaoTesouraria} compra - Transação de compra avaliada.
 * @param {string} termoNumerico - Dígitos extraídos da busca.
 * @returns {boolean} `true` se houver correspondência exata do número da rifa (ex: '42' === '042').
 */
function compraPossuiBilheteExato(
  compra: TransacaoTesouraria,
  termoNumerico: string,
): boolean {
  if (!termoNumerico) return false;
  const numeroBuscado = Number(termoNumerico);

  return compra.bilhetes.some((bilhete) => {
    const digitosBilhete = somenteNumeros(bilhete);
    if (!digitosBilhete) return false;
    return (
      digitosBilhete === termoNumerico ||
      (!Number.isNaN(numeroBuscado) && Number(digitosBilhete) === numeroBuscado)
    );
  });
}

/**
 * Verifica se um bilhete específico corresponde ao termo numérico digitado na busca.
 * Suporta busca exata (quando `somenteExato` é `true` ou prefixo `#`/`=`) ou parcial + exata.
 *
 * @param {string} bilhete - Número do bilhete (ex: '08459').
 * @param {string} [termoBusca] - Termo de busca digitado pelo usuário.
 * @param {boolean} [somenteExato=false] - Se `true`, aceita apenas correspondência numérica exata.
 * @returns {boolean} `true` quando há correspondência numérica.
 */
export function bilheteCorrespondeBusca(
  bilhete: string,
  termoBusca?: string,
  somenteExato = false,
): boolean {
  const termoBruto = String(termoBusca || "").trim();
  const ehPrefixoExato = termoBruto.startsWith("#") || termoBruto.startsWith("=");
  const termoNumerico = somenteNumeros(termoBusca);
  if (!termoNumerico) return false;

  const digitosBilhete = somenteNumeros(bilhete);
  if (!digitosBilhete) return false;

  const numeroBuscado = Number(termoNumerico);
  const correspondeExato =
    digitosBilhete === termoNumerico ||
    (!Number.isNaN(numeroBuscado) && Number(digitosBilhete) === numeroBuscado);

  if (somenteExato || ehPrefixoExato) {
    return correspondeExato;
  }

  return correspondeExato || digitosBilhete.includes(termoNumerico);
}

/**
 * Seleciona os chips visíveis de bilhetes dentro do limite da UI, priorizando os
 * bilhetes que correspondem à busca numérica para nunca escondê-los atrás de `+ N`.
 *
 * @param {string[]} bilhetes - Lista completa de bilhetes da compra.
 * @param {string | undefined} termoBusca - Termo atual da caixa de busca.
 * @param {number} limite - Quantidade máxima de chips exibidos diretamente.
 * @returns {{ visiveis: string[]; ocultos: number }} Chips priorizados e contagem oculta.
 */
export function organizarChipsBilhetesVisiveis(
  bilhetes: string[],
  termoBusca: string | undefined,
  limite: number,
): { visiveis: string[]; ocultos: number } {
  const termoNumerico = somenteNumeros(termoBusca);
  if (!termoNumerico || bilhetes.length <= limite) {
    const visiveis = bilhetes.slice(0, limite);
    return {
      visiveis,
      ocultos: Math.max(0, bilhetes.length - visiveis.length),
    };
  }

  const numeroBuscado = Number(termoNumerico);
  const pontuacao = (bilhete: string): number => {
    const digitos = somenteNumeros(bilhete);
    if (!digitos) return 0;
    if (
      digitos === termoNumerico ||
      (!Number.isNaN(numeroBuscado) && Number(digitos) === numeroBuscado)
    ) {
      return 2;
    }
    if (digitos.includes(termoNumerico)) {
      return 1;
    }
    return 0;
  };

  const ordenados = [...bilhetes].sort((a, b) => pontuacao(b) - pontuacao(a));
  const visiveis = ordenados.slice(0, limite);
  return {
    visiveis,
    ocultos: Math.max(0, bilhetes.length - visiveis.length),
  };
}

/**
 * Remove prefixos explícitos de busca por bilhete (`#`, `=`, `rifa`, `bilhete`, `numero`, `nº`)
 * para distinguir buscas puras de número das buscas combinadas de nome + número.
 *
 * @param {string} busca - Texto bruto digitado na busca.
 * @returns {string} Parte textual restante sem prefixos de identificação de bilhete.
 */
function extrairTextoSemPrefixoBilhete(busca: string): string {
  return normalizarTexto(
    String(busca || "")
      .replace(/[#=]/g, " ")
      .replace(/\b(rifas?|bilhetes?|numeros?|n[°ºo]?)\b/gi, " ")
      .replace(/\d+/g, " ")
      .replace(/\s+/g, " "),
  );
}

/**
 * Avalia se os dados da compra atendem ao termo de busca pelo nome do comprador
 * (`compradorNome`), nome do vendedor/aderido (`vendedorNome`) ou número da rifa (`bilhetes`).
 * Quando a busca combina nome e número (ex.: `"Maria 10"`), exige que ambos correspondam.
 *
 * @param {TransacaoTesouraria} compra - Transação de compra.
 * @param {string} busca - Termo digitado na caixa de busca.
 * @param {boolean} [somenteBilheteExato=false] - Exige correspondência exata do número da rifa.
 * @returns {boolean} `true` se corresponder aos critérios informados.
 */
function compraPassaBusca(
  compra: TransacaoTesouraria,
  busca: string,
  somenteBilheteExato = false,
): boolean {
  const termo = normalizarTexto(busca);
  const termoNumerico = somenteNumeros(busca);

  if (!termo && !termoNumerico) return true;

  const parteTextual = extrairTextoSemPrefixoBilhete(busca);
  const nomeCompradorNormalizado = normalizarTexto(compra.compradorNome);
  const nomeVendedorNormalizado = normalizarTexto(compra.vendedorNome);
  const passaNome =
    parteTextual.length > 0 &&
    (nomeCompradorNormalizado.includes(parteTextual) ||
      nomeVendedorNormalizado.includes(parteTextual));

  const passaBilhete =
    termoNumerico.length > 0 &&
    compra.bilhetes.some((bilhete) =>
      bilheteCorrespondeBusca(bilhete, busca, somenteBilheteExato),
    );

  if (parteTextual.length > 0 && termoNumerico.length > 0) {
    return passaNome && passaBilhete;
  }

  if (termoNumerico.length > 0) {
    return passaBilhete;
  }

  return passaNome;
}

/**
 * Aplica simultaneamente os filtros de status, origem, pendência de correção, datas e busca textual.
 * Quando há busca numérica por rifa, prioriza no topo a compra com correspondência exata do bilhete.
 *
 * @param {TransacaoTesouraria[]} compras - Lista de transações da tesouraria.
 * @param {AuditoriaComprasFiltros} filtros - Conjunto de filtros ativos.
 * @returns {TransacaoTesouraria[]} Compras que satisfazem todos os filtros.
 */
export function filtrarComprasAuditaveis(
  compras: TransacaoTesouraria[],
  filtros: AuditoriaComprasFiltros,
): TransacaoTesouraria[] {
  const somenteExato = Boolean(filtros.somenteBilheteExato);
  const filtradas = compras.filter((compra) => {
    const statusValido =
      filtros.status === "todas" ||
      normalizarTexto(compra.status) === filtros.status;

    return (
      statusValido &&
      compraPassaPeriodo(compra, filtros.dataInicio, filtros.dataFim) &&
      compraPassaOrigem(compra, filtros.origem) &&
      compraPassaCorrecaoPendente(compra, filtros.somenteCorrecaoPendente) &&
      compraPassaBusca(compra, filtros.busca, somenteExato)
    );
  });

  const termoNumerico = somenteNumeros(filtros.busca);
  if (termoNumerico.length > 0 && filtradas.length > 1) {
    return [...filtradas].sort((a, b) => {
      const aExato = compraPossuiBilheteExato(a, termoNumerico) ? 1 : 0;
      const bExato = compraPossuiBilheteExato(b, termoNumerico) ? 1 : 0;
      return bExato - aExato;
    });
  }

  return filtradas;
}

/**
 * Verifica se algum filtro além do padrão está ativo na tela de auditoria.
 *
 * @param {AuditoriaComprasFiltros} filtros - Filtros atuais da tela.
 * @returns {boolean} `true` se houver busca, data, canal, correção, modo exato ou status diferente de "todas".
 */
export function filtrosAuditoriaAtivos(filtros: AuditoriaComprasFiltros): boolean {
  return Boolean(
    filtros.busca.trim() ||
      filtros.status !== "todas" ||
      (filtros.origem && filtros.origem !== "TODAS") ||
      Boolean(filtros.somenteCorrecaoPendente) ||
      Boolean(filtros.somenteBilheteExato) ||
      filtros.dataInicio ||
      filtros.dataFim,
  );
}
