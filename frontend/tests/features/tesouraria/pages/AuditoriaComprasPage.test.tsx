import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuditoriaComprasPage } from "@/features/tesouraria/pages/AuditoriaComprasPage";
import { auditoriaComprasService } from "@/features/tesouraria/services/auditoriaComprasService";

vi.mock("@/shared/hooks/useDebounce", () => ({
  useDebounce: vi.fn((val) => val),
}));

vi.mock("@/features/tesouraria/services/auditoriaComprasService", () => ({
  auditoriaComprasService: {
    buscarHistoricoDetalhado: vi.fn(),
    atualizarComprador: vi.fn(),
    reenviarEmailComprovante: vi.fn(),
  },
}));

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <AuditoriaComprasPage />
    </QueryClientProvider>,
  );
}

const matchMediaOriginal = window.matchMedia;

function simularViewport(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

const historicoMock = [
  {
    id: "comprador_maria",
    vendedorId: "aderido_ana",
    vendedorNome: "Ana Vendedora",
    vendedorCpf: "11122233344",
    compradorId: "comprador_maria",
    compradorNome: "Maria Souza",
    compradorEmail: "maria@teste.com",
    compradorTelefone: "35999990000",
    dataReserva: "2026-05-01T10:00:00.000-03:00",
    dataPagamento: "2026-05-02T10:00:00.000-03:00",
    status: "pago",
    comprovanteUrl: "https://storage.mock/comprovante-maria.png",
    bilhetes: ["001", "002"],
    valorTotal: 20,
  },
  {
    id: "comprador_joao",
    vendedorId: "aderido_bruno",
    vendedorNome: "Bruno Vendedor",
    vendedorCpf: "55566677788",
    compradorId: "comprador_joao",
    compradorNome: "João Lima",
    compradorEmail: "joao@teste.com",
    compradorTelefone: "35988887777",
    dataReserva: "2026-05-10T10:00:00.000-03:00",
    dataPagamento: "-",
    status: "pendente",
    comprovanteUrl: null,
    bilhetes: ["003"],
    valorTotal: 10,
  },
];

describe("Página <AuditoriaComprasPage />", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    simularViewport(false);

    vi.mocked(
      auditoriaComprasService.buscarHistoricoDetalhado,
    ).mockResolvedValue(historicoMock);
    vi.mocked(auditoriaComprasService.atualizarComprador).mockResolvedValue({
      sucesso: true,
    });
    vi.mocked(
      auditoriaComprasService.reenviarEmailComprovante,
    ).mockResolvedValue({
      sucesso: true,
      mensagem: "E-mail de comprovante reenviado.",
      envio: {
        compradorId: "comprador_maria",
        email: "maria@teste.com",
        rifas: ["001", "002"],
        status: "aprovado",
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: matchMediaOriginal,
    });
  });

  it("Deve renderizar auditoria, resumo enxuto sem valores monetários e compras agrupadas", async () => {
    renderPage();

    expect(await screen.findByText("Auditoria de compras")).toBeInTheDocument();
    expect(
      screen.getByText(/sem alterar vínculos da venda/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Compras Auditadas")).toBeInTheDocument();
    expect(screen.getByText("1 compras")).toBeInTheDocument();
    expect(screen.getByText("2 rifas")).toBeInTheDocument();
    expect(
      screen.queryByText(/compra\(s\) encontrada\(s\)/i),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText("Maria Souza").length).toBeGreaterThan(0);
    expect(screen.queryByText("João Lima")).not.toBeInTheDocument();
    expect(screen.getAllByText(/\(35\) \*\*\*\*\*-0000/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/ma\*\*\*@teste\.com/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/99999-0000/)).not.toBeInTheDocument();
    expect(screen.queryByText("maria@teste.com")).not.toBeInTheDocument();
    expect(screen.queryByText(/ID: comprador_maria/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("001").length).toBeGreaterThan(0);
    expect(screen.getAllByText("002").length).toBeGreaterThan(0);

    // Tela de auditoria é histórico: não exibe botões de recusar/aceitar compra, apenas menu de ações
    expect(
      screen.queryByRole("button", { name: /recusar compra/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /mais ações/i }).length,
    ).toBeGreaterThan(0);
  });

  it("Deve filtrar por busca de bilhete ou comprador e não exibir chips de filtro", async () => {
    renderPage();

    const busca = await screen.findByPlaceholderText(
      /buscar por comprador, aderido ou nº da rifa/i,
    );

    // Chips de status não devem existir (tela exclusiva de compras pagas)
    expect(screen.queryByText("Pendentes")).not.toBeInTheDocument();
    expect(screen.queryByText("Recusadas")).not.toBeInTheDocument();

    fireEvent.change(busca, { target: { value: "001" } });
    expect(screen.getAllByText("Maria Souza").length).toBeGreaterThan(0);

    fireEvent.change(busca, { target: { value: "003" } });
    expect(screen.queryByText("Maria Souza")).not.toBeInTheDocument();
    expect(screen.getByText("Nenhuma compra encontrada")).toBeInTheDocument();
  });

  it("Deve mostrar estado vazio e desabilitar exportação CSV quando não houver resultados", async () => {
    renderPage();

    const busca = await screen.findByPlaceholderText(
      /buscar por comprador, aderido ou nº da rifa/i,
    );

    fireEvent.change(busca, { target: { value: "compra inexistente" } });

    expect(screen.getByText("Nenhuma compra encontrada")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /exportar csv/i })).toBeDisabled();
  });

  it("Deve renderizar filtros mobile enxutos e cards de compra", async () => {
    simularViewport(true);

    renderPage();

    expect(
      await screen.findByPlaceholderText(
        /buscar por comprador, aderido ou nº da rifa/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /exportar csv/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Maria Souza").length).toBeGreaterThan(0);
    expect(screen.queryByText("João Lima")).not.toBeInTheDocument();
    expect(screen.queryByText("Sem comprovante")).not.toBeInTheDocument();
  });

  it("Deve abrir detalhes, editar comprador e visualizar comprovante", async () => {
    const detalhes = renderPage();

    await screen.findByText("Auditoria de compras");

    fireEvent.click(screen.getAllByRole("button", { name: /mais ações/i })[0]);
    fireEvent.click(
      await screen.findByRole("menuitem", { name: /ver detalhes da compra/i }),
    );
    expect(screen.getByText("Detalhes da compra")).toBeInTheDocument();
    expect(screen.queryByText("Campos bloqueados")).not.toBeInTheDocument();
    expect(screen.getByText("***.222.333-**")).toBeInTheDocument();
    expect(screen.queryByText("11122233344")).not.toBeInTheDocument();
    expect(screen.getByText("ma***@teste.com")).toBeInTheDocument();
    expect(screen.getByText("(35) *****-0000")).toBeInTheDocument();
    expect(screen.queryByText("(35) 99999-0000")).not.toBeInTheDocument();

    detalhes.unmount();

    const edicao = renderPage();

    await screen.findByText("Auditoria de compras");

    fireEvent.click(
      screen.getAllByRole("button", { name: /editar comprador/i })[0],
    );

    expect(screen.getByText("Editar dados do comprador")).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: /nome do comprador/i }),
    ).toHaveValue("Maria Souza");
    expect(screen.queryByText("Dados editáveis")).not.toBeInTheDocument();
    expect(screen.queryByText("Campos bloqueados")).not.toBeInTheDocument();

    fireEvent.change(
      screen.getByRole("textbox", { name: /nome do comprador/i }),
      {
        target: { value: "Maria Atualizada" },
      },
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: /e-mail do comprador/i }),
      {
        target: { value: "maria.atualizada@teste.com" },
      },
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: /telefone do comprador/i }),
      {
        target: { value: "35977776666" },
      },
    );

    fireEvent.click(screen.getByRole("button", { name: /salvar alterações/i }));

    await waitFor(() => {
      expect(auditoriaComprasService.atualizarComprador).toHaveBeenCalledWith(
        "comprador_maria",
        {
          nome: "Maria Atualizada",
          email: "maria.atualizada@teste.com",
          telefone: "35977776666",
        },
      );
    });

    edicao.unmount();

    renderPage();

    await screen.findByText("Auditoria de compras");

    const botaoComprovanteHabilitado = screen
      .getAllByRole("button", { name: /ver comprovante/i })
      .find((botao) => !botao.hasAttribute("disabled"));

    expect(botaoComprovanteHabilitado).toBeDefined();
    fireEvent.click(botaoComprovanteHabilitado!);

    expect(screen.getByAltText("Comprovante Pix")).toBeInTheDocument();
  }, 15000);

  it("Deve reenviar e-mail de comprovante apenas para compra paga com e-mail", async () => {
    vi.mocked(
      auditoriaComprasService.buscarHistoricoDetalhado,
    ).mockResolvedValueOnce([
      {
        id: "comprador_maria",
        vendedorId: "aderido_ana",
        vendedorNome: "Ana Vendedora",
        vendedorCpf: "11122233344",
        compradorId: "comprador_maria",
        compradorNome: "Maria Souza",
        compradorEmail: "maria@teste.com",
        compradorTelefone: "35999990000",
        dataReserva: "2026-05-01T10:00:00.000-03:00",
        dataPagamento: "2026-05-02T10:00:00.000-03:00",
        status: "pago",
        comprovanteUrl: "https://storage.mock/comprovante-maria.png",
        bilhetes: ["001", "002"],
        valorTotal: 20,
      },
      {
        id: "comprador_carlos",
        vendedorId: "aderido_bruno",
        vendedorNome: "Bruno Vendedor",
        vendedorCpf: "55566677788",
        compradorId: "comprador_carlos",
        compradorNome: "Carlos Sem Email",
        compradorEmail: "",
        compradorTelefone: "35988887777",
        dataReserva: "2026-05-10T10:00:00.000-03:00",
        dataPagamento: "2026-05-10T11:00:00.000-03:00",
        status: "pago",
        comprovanteUrl: null,
        bilhetes: ["004"],
        valorTotal: 10,
      },
    ]);

    let resolverEnvio: (valor: any) => void = () => {};
    vi.mocked(
      auditoriaComprasService.reenviarEmailComprovante,
    ).mockReturnValueOnce(
      new Promise((resolve) => {
        resolverEnvio = resolve;
      }),
    );

    renderPage();

    await screen.findByText("Auditoria de compras");

    const botoesMaisAcoes = screen.getAllByRole("button", {
      name: /mais ações/i,
    });
    expect(botoesMaisAcoes.length).toBeGreaterThanOrEqual(2);

    // Compra pendente (João Lima - segundo item) deve ter reenvio de e-mail desabilitado no menu
    fireEvent.click(botoesMaisAcoes[1]);
    const itemDesabilitado = await screen.findByRole("menuitem", {
      name: /reenviar e-mail/i,
    });
    expect(itemDesabilitado).toHaveAttribute("aria-disabled", "true");
    fireEvent.keyDown(itemDesabilitado, { key: "Escape" });

    // Compra paga com e-mail (Maria Souza - primeiro item) deve permitir reenvio
    fireEvent.click(botoesMaisAcoes[0]);
    const itemHabilitado = await screen.findByRole("menuitem", {
      name: /reenviar e-mail/i,
    });
    expect(itemHabilitado).not.toHaveAttribute("aria-disabled", "true");

    fireEvent.click(itemHabilitado);

    await waitFor(() => {
      expect(
        auditoriaComprasService.reenviarEmailComprovante,
      ).toHaveBeenCalledWith("comprador_maria");
    });

    resolverEnvio({
      sucesso: true,
      mensagem: "E-mail de comprovante reenviado.",
      envio: {
        comprador_id: "comprador_maria",
        email: "maria@teste.com",
        rifas: ["001", "002"],
        status: "aprovado",
      },
    });

    expect(
      await screen.findByText("E-mail de comprovante reenviado."),
    ).toBeInTheDocument();
  });

  it("Deve destacar bilhete buscado mesmo após o limite de 5 chips e localizar por aderido", async () => {
    vi.mocked(
      auditoriaComprasService.buscarHistoricoDetalhado,
    ).mockResolvedValueOnce([
      {
        ...historicoMock[0],
        id: "comprador_grande",
        compradorNome: "Carlos Grande",
        vendedorNome: "Aderido Especial",
        bilhetes: ["00001", "00002", "00003", "00004", "00005", "00006", "08459"],
        valorTotal: 70,
      },
    ]);

    renderPage();

    const busca = await screen.findByPlaceholderText(
      /buscar por comprador, aderido ou nº da rifa/i,
    );

    // Sem busca, 08459 fica oculto em "+ 2"
    expect(screen.queryByText("08459")).not.toBeInTheDocument();
    expect(screen.getByText("+ 2")).toBeInTheDocument();

    // Com busca "08459", o chip deve aparecer imediatamente
    fireEvent.change(busca, { target: { value: "08459" } });
    expect(await screen.findByText("08459")).toBeInTheDocument();

    // Também localiza pelo nome do aderido
    fireEvent.change(busca, { target: { value: "Aderido Especial" } });
    expect(screen.getByText("Carlos Grande")).toBeInTheDocument();
  });

  it("Deve exibir alerta de erro com botão Tentar novamente quando o carregamento falhar", async () => {
    vi.mocked(
      auditoriaComprasService.buscarHistoricoDetalhado,
    )
      .mockRejectedValueOnce(new Error("Falha de rede"))
      .mockResolvedValueOnce(historicoMock);

    renderPage();

    expect(
      await screen.findByText(/Não foi possível carregar o histórico de compras/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /tentar novamente/i }));

    expect(await screen.findByText("Maria Souza")).toBeInTheDocument();
  });
});
