import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AppErrorBoundary } from "@/shared/components/AppErrorBoundary";

function ComponenteQueQuebra({ deveQuebrar }: { deveQuebrar: boolean }) {
  if (deveQuebrar) {
    throw new Error("Falha simulada de renderização");
  }
  return <div>Conteúdo recuperado</div>;
}

describe("Componente <AppErrorBoundary />", () => {
  it("Deve capturar exceção de renderização e exibir fallback amigável em vez de tela branca", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <AppErrorBoundary compacto titulo="Erro no checkout">
        <ComponenteQueQuebra deveQuebrar={true} />
      </AppErrorBoundary>,
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Erro no checkout")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /recarregar página/i }),
    ).toBeInTheDocument();

    consoleSpy.mockRestore();
  });

  it("Deve acionar onReset e tentar renderizar novamente quando clicar em Tentar novamente", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const onReset = vi.fn();

    function Wrapper() {
      const [quebrar, setQuebrar] = useState(true);

      return (
        <AppErrorBoundary
          onReset={() => {
            setQuebrar(false);
            onReset();
          }}
        >
          <ComponenteQueQuebra deveQuebrar={quebrar} />
        </AppErrorBoundary>
      );
    }

    render(<Wrapper />);

    expect(screen.getByRole("alert")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /tentar novamente/i }));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Conteúdo recuperado")).toBeInTheDocument();

    consoleSpy.mockRestore();
  });
});
