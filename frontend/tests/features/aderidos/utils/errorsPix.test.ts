// ============================================================================
// ARQUIVO: frontend/tests/features/aderidos/utils/errorsPix.test.ts
// ============================================================================
import { describe, expect, it } from "vitest";

import { obterMensagemErroPix } from "@/features/aderidos/utils/errorsPix";

describe("obterMensagemErroPix", () => {
  it("deve traduzir erro 429 / RATE_LIMIT para mensagem amigável", () => {
    const erro = Object.assign(new Error("Muitas requisições."), {
      code: "RATE_LIMIT",
      status: 429,
    });

    expect(obterMensagemErroPix(erro)).toContain("Aguarde alguns segundos");
  });

  it("deve traduzir PAGAMENTO_EM_CRIACAO e RIFA_INDISPONIVEL", () => {
    expect(
      obterMensagemErroPix(new Error("PAGAMENTO_EM_CRIACAO")),
    ).toContain("geração de Pix em andamento");
    expect(
      obterMensagemErroPix(new Error("RIFA_INDISPONIVEL")),
    ).toContain("acabaram de ser reservadas ou vendidas");
  });

  it("deve traduzir erros de Storage / formato inválido no envio do comprovante", () => {
    const erroStorage = Object.assign(new Error("Firebase Storage: User does not have permission"), {
      code: "storage/unauthorized",
    });

    expect(obterMensagemErroPix(erroStorage)).toContain("comprovante");
    expect(
      obterMensagemErroPix(new Error("STORAGE_TIPO_ARQUIVO_INVALIDO")),
    ).toContain("imagem (JPG/PNG/WEBP/HEIC) ou PDF");
  });
});
