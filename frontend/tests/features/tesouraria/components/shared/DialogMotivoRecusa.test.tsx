import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DialogMotivoRecusa } from "../../../../../src/features/tesouraria/components/shared/DialogMotivoRecusa";
import { MOTIVOS_RECUSA_PADRAO } from "../../../../../src/shared/utils/motivosRecusa";

describe("DialogMotivoRecusa", () => {
  const motivoIlegivel = MOTIVOS_RECUSA_PADRAO[2];
  const motivoValor = MOTIVOS_RECUSA_PADRAO[1];

  it("Deve permitir selecionar múltiplos motivos em chips, combinar com observação livre e confirmar", () => {
    const onConfirmar = vi.fn();
    const onClose = vi.fn();

    render(
      <DialogMotivoRecusa
        open={true}
        titulo="Recusar Pagamento"
        labelCampo="Motivo da recusa"
        textoConfirmar="Recusar"
        onClose={onClose}
        onConfirmar={onConfirmar}
      />,
    );

    const btnConfirmar = screen.getByRole("button", { name: "Recusar" });
    expect(btnConfirmar).toBeDisabled();

    fireEvent.click(screen.getByText(motivoIlegivel));
    fireEvent.click(screen.getByText(motivoValor));

    expect(btnConfirmar).not.toBeDisabled();

    const input = screen.getByLabelText(/Motivo da recusa/i);
    fireEvent.change(input, { target: { value: "Enviar PDF original" } });

    fireEvent.click(btnConfirmar);

    expect(onConfirmar).toHaveBeenCalledTimes(1);
    expect(onConfirmar).toHaveBeenCalledWith(
      `${motivoIlegivel}\n${motivoValor}\nEnviar PDF original`,
    );
  });

  it("Deve permitir alternar seleção do chip e limpar selecionados", () => {
    const onConfirmar = vi.fn();

    render(
      <DialogMotivoRecusa
        open={true}
        titulo="Recusar"
        onClose={vi.fn()}
        onConfirmar={onConfirmar}
      />,
    );

    fireEvent.click(screen.getByText(motivoIlegivel));
    fireEvent.click(screen.getByText(motivoValor));

    // Desmarca um dos motivos
    fireEvent.click(screen.getByText(motivoValor));
    fireEvent.click(screen.getByRole("button", { name: /confirmar/i }));

    expect(onConfirmar).toHaveBeenCalledWith(motivoIlegivel);
  });

  it("Deve limpar os motivos selecionados ao clicar em Limpar", () => {
    render(
      <DialogMotivoRecusa
        open={true}
        titulo="Recusar"
        textoConfirmar="Recusar"
        onClose={vi.fn()}
        onConfirmar={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText(motivoIlegivel));
    const btnLimpar = screen.getByRole("button", { name: /limpar/i });
    fireEvent.click(btnLimpar);

    expect(screen.getByRole("button", { name: "Recusar" })).toBeDisabled();
  });
});
