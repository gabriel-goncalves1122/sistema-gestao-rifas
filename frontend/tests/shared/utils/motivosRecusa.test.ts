import { describe, expect, it } from "vitest";
import {
  MOTIVOS_RECUSA_PADRAO,
  compilarMotivosRecusa,
  parsearMotivosRecusa,
} from "../../../src/shared/utils/motivosRecusa";

describe("motivosRecusa", () => {
  it("Deve expor a lista padrão de motivos com 7 opções", () => {
    expect(MOTIVOS_RECUSA_PADRAO).toHaveLength(7);
    expect(MOTIVOS_RECUSA_PADRAO).toContain(
      "Comprovante ilegível, cortado ou sem dados do Pix",
    );
  });

  it("compilarMotivosRecusa deve unir múltiplos selecionados e observação sem duplicar", () => {
    const resultado = compilarMotivosRecusa(
      ["Comprovante ilegível, cortado ou sem dados do Pix", "Valor transferido diverge do pedido"],
      "comprovante ilegível, cortado ou sem dados do pix",
    );
    expect(resultado).toBe(
      "Comprovante ilegível, cortado ou sem dados do Pix\nValor transferido diverge do pedido",
    );

    const comObservacao = compilarMotivosRecusa(
      ["Comprovante ilegível, cortado ou sem dados do Pix"],
      "Faltou o código E2E",
    );
    expect(comObservacao).toBe(
      "Comprovante ilegível, cortado ou sem dados do Pix\nFaltou o código E2E",
    );
  });

  it("compilarMotivosRecusa deve retornar string vazia quando não houver entrada válida", () => {
    expect(compilarMotivosRecusa([], "   ")).toBe("");
  });

  it("parsearMotivosRecusa deve dividir por quebra de linha, ponto e vírgula e bullets sem duplicar", () => {
    expect(parsearMotivosRecusa(null)).toEqual([]);
    expect(parsearMotivosRecusa("   ")).toEqual([]);
    expect(
      parsearMotivosRecusa("• Comprovante ilegível\n- Valor divergente; comprovante ilegível"),
    ).toEqual(["Comprovante ilegível", "Valor divergente"]);
  });
});
