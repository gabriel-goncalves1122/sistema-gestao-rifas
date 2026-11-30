// ============================================================================
// TRATAMENTO DE ERROS DO PIX
//
// Funcoes para normalizar mensagens de erro do fluxo de checkout Pix
// antes de exibir ao usuario.
// ============================================================================

/**
 * Converte erros brutos, códigos HTTP/API ou códigos do Firebase Storage do fluxo
 * de Checkout Pix em mensagens claras e acionáveis para o usuário final.
 *
 * @param {unknown} error - Instância de erro capturada na chamada de API ou upload.
 * @returns {string} Mensagem amigável para exibição no alerta do modal.
 */
export function obterMensagemErroPix(error: unknown): string {
  const mensagem = error instanceof Error ? error.message : "";
  const codigo =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code || "")
      : "";
  const statusHttp =
    typeof error === "object" && error !== null && "status" in error
      ? Number((error as { status?: unknown }).status)
      : undefined;
  const combinado = `${codigo} ${mensagem}`;

  if (statusHttp === 429 || /RATE_LIMIT|Muitas requisições|Muitas tentativas/i.test(combinado)) {
    return "Muitas solicitações no momento. Aguarde alguns segundos e tente novamente.";
  }

  if (/PAGAMENTO_EM_CRIACAO/i.test(combinado)) {
    return "Já existe uma geração de Pix em andamento para estas rifas. Aguarde alguns segundos e tente novamente.";
  }

  if (/RIFA_INDISPONIVEL/i.test(combinado)) {
    return "Uma ou mais rifas selecionadas acabaram de ser reservadas ou vendidas. Atualize a página e verifique suas rifas.";
  }

  if (/RIFA_NOT_FOUND/i.test(combinado)) {
    return "Uma ou mais rifas selecionadas não foram encontradas. Atualize a página e tente novamente.";
  }

  if (/STORAGE_TIPO_ARQUIVO_INVALIDO|storage\/unauthorized/i.test(combinado)) {
    return "Não foi possível enviar o comprovante (formato não reconhecido ou sem permissão no momento). Envie uma imagem (JPG/PNG/WEBP/HEIC) ou PDF válido e tente novamente.";
  }

  if (/storage\/retry-limit-exceeded|storage\/canceled/i.test(combinado)) {
    return "Falha de conexão ao enviar o comprovante. Verifique sua internet e tente novamente.";
  }

  if (/404|not found|não encontrado|nao encontrado/i.test(mensagem)) {
    return "Pagamento via Pix indisponivel no momento. O backend ainda nao respondeu a este contrato.";
  }

  if (/MERCADOPAGO_DOCUMENTO_INVALIDO|cpf ou cnpj informado/i.test(mensagem)) {
    return "O CPF ou CNPJ informado é inválido. Verifique os números digitados.";
  }

  if (/MERCADOPAGO_EMAIL_INVALIDO|e-mail do comprador foi recusado/i.test(mensagem)) {
    return "O e-mail do comprador foi recusado pelo banco. Verifique se foi digitado corretamente.";
  }

  if (/MERCADOPAGO_DADOS_PAGADOR_INVALIDOS|dados do comprador foram recusados/i.test(mensagem)) {
    return "Os dados do comprador foram recusados pelo banco (verifique CPF, e-mail e nome).";
  }

  return mensagem || "Nao foi possivel concluir a operacao via Pix agora.";
}
