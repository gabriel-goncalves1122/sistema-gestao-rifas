/**
 * Remove todos os caracteres não numéricos de uma string, retornando apenas dígitos.
 *
 * @param {string | null} [valor] - Texto bruto (ex: telefone ou CPF formatado).
 * @returns {string} String contendo exclusivamente dígitos numéricos (0-9).
 */
export function somenteNumeros(valor?: string | null) {
  return String(valor || "").replace(/\D/g, "");
}

/**
 * Remove acentuação gráfica (diacríticos) e converte o texto para minúsculas sem espaços nas pontas.
 *
 * @param {string | null} [valor] - Texto bruto a ser normalizado.
 * @returns {string} Texto normalizado sem acentos e em minúsculas.
 */
export function normalizarTexto(valor?: string | null): string {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Converte uma string qualquer em slug seguro para nomes de arquivo e atributos de teste.
 *
 * @param {string | null} [valor] - Texto de origem.
 * @returns {string} String hifenizada contendo apenas caracteres alfanuméricos minúsculos.
 */
export function gerarSlug(valor?: string | null): string {
  return normalizarTexto(valor)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Formata uma string de CPF progressivamente para exibição ou máscara de entrada (`000.000.000-00`).
 *
 * @param {string | null} [valor] - Dígitos ou CPF parcial/completo.
 * @returns {string} CPF formatado com pontos e traço.
 */
export function formatarCpf(valor?: string | null) {
  const apenasNumeros = somenteNumeros(valor).slice(0, 11);
  if (apenasNumeros.length <= 3) return apenasNumeros;
  if (apenasNumeros.length <= 6) return `${apenasNumeros.slice(0, 3)}.${apenasNumeros.slice(3)}`;
  if (apenasNumeros.length <= 9) return `${apenasNumeros.slice(0, 3)}.${apenasNumeros.slice(3, 6)}.${apenasNumeros.slice(6)}`;
  return `${apenasNumeros.slice(0, 3)}.${apenasNumeros.slice(3, 6)}.${apenasNumeros.slice(6, 9)}-${apenasNumeros.slice(9)}`;
}

/**
 * Formata um valor numérico monetário para o padrão brasileiro (`R$ 1.250,00`).
 *
 * @param {number | null} [valor] - Quantia em reais.
 * @returns {string} String monetária formatada em BRL.
 */
export function formatarMoeda(valor?: number | null) {
  const valorSeguro = Number.isFinite(valor) ? Number(valor) : 0;

  return valorSeguro.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/**
 * Formata um timestamp ISO ou data completa para o formato data e hora brasileiro (`DD/MM/AAAA HH:mm:ss`).
 *
 * @param {string | null} [data] - String ISO ou representação de data.
 * @returns {string} Data e hora formatadas ou aviso de indisponibilidade.
 */
export function formatarData(data?: string | null) {
  if (!data || data === "-") return "Data não informada";

  const dataConvertida = new Date(data);

  if (Number.isNaN(dataConvertida.getTime())) return "Data inválida";

  return dataConvertida.toLocaleString("pt-BR");
}

/**
 * Formata um timestamp ISO apenas com a data brasileira abreviada (`DD/MM/AAAA`).
 *
 * @param {string | null} [data] - String de data.
 * @returns {string} Data curta formatada ou aviso de indisponibilidade.
 */
export function formatarDataCurta(data?: string | null) {
  if (!data || data === "-") return "Data não informada";

  const dataConvertida = new Date(data);

  if (Number.isNaN(dataConvertida.getTime())) return "Data inválida";

  return dataConvertida.toLocaleDateString("pt-BR");
}

/**
 * Aplica máscara de telefone brasileiro com DDD, suportando telefones fixos (8 dígitos) e celulares (9 dígitos).
 *
 * @param {string | null} [valor] - Número de telefone bruto.
 * @returns {string} Telefone formatado como `(XX) XXXX-XXXX` ou `(XX) XXXXX-XXXX`.
 */
export function formatarTelefone(valor?: string | null): string {
  if (!valor) return "";
  const apenasNumeros = valor.replace(/\D/g, "").slice(0, 11);

  if (apenasNumeros.length <= 2) {
    return apenasNumeros;
  }

  if (apenasNumeros.length <= 7) {
    return `(${apenasNumeros.slice(0, 2)}) ${apenasNumeros.slice(2)}`;
  }

  if (apenasNumeros.length <= 10) {
    return `(${apenasNumeros.slice(0, 2)}) ${apenasNumeros.slice(
      2,
      6,
    )}-${apenasNumeros.slice(6)}`;
  }

  return `(${apenasNumeros.slice(0, 2)}) ${apenasNumeros.slice(
    2,
    7,
  )}-${apenasNumeros.slice(7)}`;
}

/**
 * Formata um número inteiro ou quantitativo usando separadores de milhar brasileiros.
 *
 * @param {number | null} [valor] - Valor numérico a formatar (valores não finitos resultam em `0`).
 * @returns {string} String numérica formatada segundo `pt-BR`.
 */
export function formatarInteiro(valor?: number | null): string {
  const valorSeguro = Number.isFinite(valor) ? Number(valor) : 0;
  return valorSeguro.toLocaleString("pt-BR");
}

/**
 * Formata valores monetários compactos para rótulos de eixos em gráficos (`R$ 5 mil` ou `R$ 500`).
 *
 * @param {number} valor - Valor monetário numérico do tick do eixo.
 * @returns {string} Rótulo compacto formatado.
 */
export function formatarValorEixo(valor: number): string {
  if (valor >= 1000) {
    return `R$ ${Math.round(valor / 1000)} mil`;
  }
  return `R$ ${valor}`;
}

/**
 * Mascara e formata um CPF no padrão LGPD (`***.XXX.XXX-**`), preservando apenas
 * os 6 dígitos centrais para conferência sem expor os blocos extremos do documento.
 *
 * @param {string | null} [valor] - CPF bruto ou formatado.
 * @returns {string} CPF mascarado no padrão LGPD ou `'Não informado'`.
 */
export function mascararCpfLgpd(valor?: string | null): string {
  if (!valor) return "Não informado";
  const digitos = somenteNumeros(valor);
  if (!digitos) return "Não informado";

  if (digitos.length === 11) {
    return `***.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-**`;
  }

  if (digitos.length === 14) {
    return `**.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/****-**`;
  }

  return "***.***.***-**";
}

/**
 * Mascara um endereço de e-mail para exibição compatível com LGPD (`ab***@dominio.com`),
 * ocultando a maior parte da caixa postal e preservando apenas o prefixo inicial e o domínio.
 *
 * @param {string | null} [valor] - E-mail completo.
 * @returns {string} E-mail mascarado ou `'Não informado'`.
 */
export function mascararEmailLgpd(valor?: string | null): string {
  const limpo = String(valor || "").trim();
  if (!limpo) return "Não informado";

  const arrobaIdx = limpo.indexOf("@");
  if (arrobaIdx <= 0) return "***";

  const local = limpo.slice(0, arrobaIdx);
  const dominio = limpo.slice(arrobaIdx + 1);
  const prefixo = local.slice(0, local.length > 2 ? 2 : 1);

  return `${prefixo}***@${dominio}`;
}

/**
 * Mascara um número de telefone no padrão LGPD (`(XX) *****-XXXX` ou `(XX) ****-XXXX`),
 * preservando apenas o DDD e os 4 últimos dígitos para conferência rápida em projeções/sorteios.
 *
 * @param {string | null} [valor] - Telefone bruto ou formatado.
 * @returns {string} Telefone mascarado ou `'Não informado'`.
 */
export function mascararTelefoneLgpd(valor?: string | null): string {
  const digitos = somenteNumeros(valor).slice(0, 11);
  if (!digitos) return "Não informado";

  if (digitos.length >= 10) {
    const ddd = digitos.slice(0, 2);
    const blocoOculto = digitos.length === 11 ? "*****" : "****";
    return `(${ddd}) ${blocoOculto}-${digitos.slice(-4)}`;
  }

  if (digitos.length >= 4) {
    return `****-${digitos.slice(-4)}`;
  }

  return "****";
}
