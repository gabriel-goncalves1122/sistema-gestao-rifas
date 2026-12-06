import { describe, expect, it } from "vitest";

import {
  calcularContagensAuditoria,
  calcularResumoAuditoria,
} from "@/features/tesouraria/utils/auditoriaComprasMetricasUtils";
import { criarCsvAuditoriaCompras } from "@/features/tesouraria/utils/auditoriaComprasExportUtils";
import {
  FILTROS_AUDITORIA_COMPRAS_VAZIOS,
  bilheteCorrespondeBusca,
  filtrarComprasAuditaveis,
  filtrosAuditoriaAtivos,
  organizarChipsBilhetesVisiveis,
  origemLabelAuditoria,
} from "@/features/tesouraria/utils/auditoriaComprasFiltrosUtils";
import {
  origemSxAuditoria,
  correcaoPendenteSxAuditoria,
} from "@/features/tesouraria/styles/auditoriaComprasStyles";
import { TransacaoTesouraria } from "@/features/tesouraria/types/auditoriaCompras";

const compras: TransacaoTesouraria[] = [
  {
    id: "compra_pix_1",
    dataReserva: "2026-05-01T10:00:00.000-03:00",
    dataPagamento: "2026-05-01T10:05:00.000-03:00",
    vendedorId: "vend_1",
    vendedorNome: "Ana Vendedora",
    vendedorCpf: "11122233344",
    compradorId: "comprador_maria",
    compradorNome: "Maria Souza",
    compradorEmail: "maria@teste.com",
    compradorTelefone: "35999990000",
    status: "pago",
    origem: "PIX",
    pixOrderId: "order_pix_999",
    statusPagamentoBanco: "CONCLUIDO",
    comprovanteUrl: null,
    bilhetes: ["001", "002"],
    valorTotal: 20,
    valorLiquido: 19.4,
    correcaoPendente: false,
  },
  {
    id: "compra_comprovante_2",
    dataReserva: "2026-05-10T10:00:00.000-03:00",
    dataPagamento: null,
    vendedorId: "vend_2",
    vendedorNome: "Bruno Vendedor",
    vendedorCpf: "55566677788",
    compradorId: "comprador_joao",
    compradorNome: "João Lima",
    compradorEmail: "joao@teste.com",
    compradorTelefone: "35988887777",
    status: "pendente",
    origem: "COMPROVANTE",
    comprovanteUrl: "https://storage.mock/comprovante-joao.png",
    bilhetes: ["003", "103"],
    valorTotal: 20,
    valorLiquido: 20,
    correcaoPendente: true,
  },
];

describe("Utils: histórico de auditoria", () => {
  it("Deve filtrar estritamente por nome do comprador ou número da rifa, além de status, período, canal e correção", () => {
    // Busca por bilhete exato ou sem zero à esquerda
    expect(
      filtrarComprasAuditaveis(compras, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        busca: "003",
      }),
    ).toHaveLength(1);

    expect(
      filtrarComprasAuditaveis(compras, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        busca: "3",
      }),
    ).toHaveLength(1);

    // Busca por nome do comprador (sem acento)
    expect(
      filtrarComprasAuditaveis(compras, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        busca: "joao lima",
      }),
    ).toHaveLength(1);

    // NÃO deve vazar busca por pixOrderId, CPF do vendedor, telefone ou data
    expect(
      filtrarComprasAuditaveis(compras, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        busca: "order_pix_999",
      }),
    ).toHaveLength(0);

    expect(
      filtrarComprasAuditaveis(compras, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        busca: "11122233344",
      }),
    ).toHaveLength(0);

    expect(
      filtrarComprasAuditaveis(compras, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        busca: "35999990000",
      }),
    ).toHaveLength(0);

    // Filtro por status
    expect(
      filtrarComprasAuditaveis(compras, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        status: "pendente",
      }),
    ).toHaveLength(1);

    // Filtro por data
    expect(
      filtrarComprasAuditaveis(compras, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        dataInicio: "2026-05-09",
      }),
    ).toHaveLength(1);

    // Filtro por canal Pix
    expect(
      filtrarComprasAuditaveis(compras, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        origem: "PIX",
      }),
    ).toHaveLength(1);

    // Filtro por canal Comprovante
    expect(
      filtrarComprasAuditaveis(compras, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        origem: "COMPROVANTE",
      }),
    ).toHaveLength(1);

    // Filtro por somente correção pendente
    expect(
      filtrarComprasAuditaveis(compras, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        somenteCorrecaoPendente: true,
      }),
    ).toHaveLength(1);
    expect(
      filtrarComprasAuditaveis(compras, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        somenteCorrecaoPendente: true,
      })[0].compradorNome,
    ).toBe("João Lima");
  });

  it("Deve priorizar compra com bilhete exato no topo ao buscar por número", () => {
    const listaComParcialPrimeiro: TransacaoTesouraria[] = [
      { ...compras[0], id: "parcial", bilhetes: ["142"] },
      { ...compras[1], id: "exato", bilhetes: ["042"] },
    ];

    const resultado = filtrarComprasAuditaveis(listaComParcialPrimeiro, {
      ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
      busca: "42",
    });

    expect(resultado).toHaveLength(2);
    expect(resultado[0].id).toBe("exato");
    expect(resultado[1].id).toBe("parcial");
  });

  it("Deve calcular resumo e contagens com discriminação de canais e pendências", () => {
    const resumo = calcularResumoAuditoria(compras);

    expect(resumo.totalCompras).toBe(2);
    expect(resumo.totalRifas).toBe(4);
    expect(resumo.valorTotal).toBe(40);
    expect(resumo.valorLiquido).toBeCloseTo(39.4, 2);
    expect(resumo.comprasPix).toBe(1);
    expect(resumo.comprasComprovante).toBe(1);
    expect(resumo.pagas).toBe(1);
    expect(resumo.pendentes).toBe(1);

    const contagens = calcularContagensAuditoria(compras);
    expect(contagens).toEqual({
      todas: 2,
      pago: 1,
      pendente: 1,
      recusado: 0,
      pix: 1,
      comprovante: 1,
      correcaoPendente: 1,
    });
  });

  it("Deve gerar CSV auditável com canal de origem, valor líquido e correção", () => {
    const csv = criarCsvAuditoriaCompras(compras);

    expect(csv).toContain("Origem");
    expect(csv).toContain("Valor Líquido (R$)");
    expect(csv).toContain("Status Banco");
    expect(csv).toContain("Correção Pendente");
    expect(csv).toContain("Maria Souza");
    expect(csv).toContain("Pix");
    expect(csv).toContain("Comprovante");
  });

  it("Deve identificar corretamente quando há filtros ativos", () => {
    expect(filtrosAuditoriaAtivos(FILTROS_AUDITORIA_COMPRAS_VAZIOS)).toBe(false);

    expect(
      filtrosAuditoriaAtivos({
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        origem: "PIX",
      }),
    ).toBe(true);

    expect(
      filtrosAuditoriaAtivos({
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        somenteCorrecaoPendente: true,
      }),
    ).toBe(true);
  });

  it("Deve retornar rótulos e estilos para origem e pendências", () => {
    expect(origemLabelAuditoria("PIX")).toBe("Pix");
    expect(origemLabelAuditoria("COMPROVANTE")).toBe("Comprovante");
    expect(origemLabelAuditoria(undefined)).toBe("Comprovante");

    expect(origemSxAuditoria("PIX")).toBeDefined();
    expect(origemSxAuditoria("COMPROVANTE")).toBeDefined();
    expect(correcaoPendenteSxAuditoria()).toBeDefined();
  });

  it("Deve buscar pelo nome do vendedor (aderido) e priorizar chip do bilhete buscado dentro do limite", () => {
    const porVendedor = filtrarComprasAuditaveis(compras, {
      ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
      busca: "Ana Vendedora",
    });
    expect(porVendedor).toHaveLength(1);
    expect(porVendedor[0].compradorNome).toBe("Maria Souza");

    const listaGrande = ["00001", "00002", "00003", "00004", "00005", "00006", "08459"];
    const chips = organizarChipsBilhetesVisiveis(listaGrande, "08459", 5);
    expect(chips.visiveis).toHaveLength(5);
    expect(chips.visiveis[0]).toBe("08459");
    expect(chips.ocultos).toBe(2);
    expect(bilheteCorrespondeBusca("08459", "8459")).toBe(true);
    expect(bilheteCorrespondeBusca("00001", "08459")).toBe(false);
  });

  it("Deve exigir correspondência exata no modo sorteio, evitar falso positivo em busca mista e respeitar fuso de Brasília", () => {
    const lista = [
      { ...compras[0], id: "c_042", compradorNome: "Maria Souza", bilhetes: ["042"] },
      { ...compras[1], id: "c_142", compradorNome: "João Lima", bilhetes: ["142"] },
    ];

    // Modo exato: "42" ou "#42" encontra apenas "042" (não "142")
    expect(
      filtrarComprasAuditaveis(lista, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        busca: "42",
        somenteBilheteExato: true,
      }).map((c) => c.id),
    ).toEqual(["c_042"]);

    expect(
      filtrarComprasAuditaveis(lista, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        busca: "#042",
      }).map((c) => c.id),
    ).toEqual(["c_042"]);

    // Busca mista nome + número ("Maria 42" bate Maria+042, mas "Maria 142" NÃO retorna João)
    expect(
      filtrarComprasAuditaveis(lista, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        busca: "Maria 42",
      }).map((c) => c.id),
    ).toEqual(["c_042"]);

    expect(
      filtrarComprasAuditaveis(lista, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        busca: "Maria 142",
      }),
    ).toHaveLength(0);

    // Prefixo "rifa 042" continua funcionando como busca de bilhete
    expect(
      filtrarComprasAuditaveis(lista, {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        busca: "rifa 042",
      }).map((c) => c.id),
    ).toEqual(["c_042"]);

    // Fuso horário de Brasília (22:30 BRT ainda é 2026-12-05, mesmo sendo 01:30 UTC do dia 06)
    const compraNoturna = {
      ...compras[0],
      id: "noturna",
      dataReserva: "2026-12-05T22:30:00.000-03:00",
    };
    expect(
      filtrarComprasAuditaveis([compraNoturna], {
        ...FILTROS_AUDITORIA_COMPRAS_VAZIOS,
        dataInicio: "2026-12-05",
        dataFim: "2026-12-05",
      }),
    ).toHaveLength(1);
  });
});
