import { memo } from "react";
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";

import { AuditoriaCompraActions } from "../shared/AuditoriaCompraActions";
import { AuditoriaCorrecaoChip } from "../shared/AuditoriaCorrecaoChip";
import { TransacaoTesouraria } from "../../../types/auditoriaCompras";
import {
  bilheteCorrespondeBusca,
  organizarChipsBilhetesVisiveis,
  origemLabelAuditoria,
} from "../../../utils/auditoriaComprasFiltrosUtils";

import {
  mascararEmailLgpd,
  mascararTelefoneLgpd,
  formatarDataCurta,
  formatarMoeda,
  normalizarTexto,
} from "@/shared/utils/formatadores";
import { colors } from "@/shared/tokens/colors";
import { surfaces } from "@/shared/tokens/surfaces";
import { components } from "@/shared/tokens/components";
import { typographyScale as typography } from "@/shared/tokens/typography";

/**
 * Propriedades para renderização do cartão mobile de auditoria de compra.
 */
export interface AuditoriaComprasCardProps {
  /** Transação de compra avaliada */
  compra: TransacaoTesouraria;
  /** Callback para abrir o arquivo de comprovante */
  onVerComprovante: (compra: TransacaoTesouraria) => void;
  /** Callback para editar os dados cadastrais do comprador */
  onEditar: (compra: TransacaoTesouraria) => void;
  /** Callback para inspecionar os detalhes protegidos da compra */
  onVerDetalhes: (compra: TransacaoTesouraria) => void;
  /** Callback para reenvio do e-mail do comprador */
  onReenviarEmailComprovante: (compra: TransacaoTesouraria) => void;
  /** Se `true`, indica que o e-mail desta compra está em reenvio */
  reenviandoEmailComprovante?: boolean;
  /** Callback opcional para aceitar compra */
  onAceitar?: (compra: TransacaoTesouraria) => void;
  /** Callback opcional para recusar compra */
  onNegar?: (compra: TransacaoTesouraria) => void;
  /** ID da ação em processamento */
  processandoAcaoId?: string | null;
  /** Termo atual da busca para priorizar e destacar o bilhete pesquisado */
  termoBusca?: string;
  /** Se `true`, destaca apenas bilhetes com correspondência numérica exata */
  somenteBilheteExato?: boolean;
}

function obterCorBordaStatus(status: string): string {
  const normalizado = normalizarTexto(status);
  if (normalizado === "pago") return colors.verdeEscuro;
  if (normalizado === "pendente") return "#D97706";
  if (normalizado === "recusado") return colors.vermelho;
  return colors.cinzaTexto;
}

/**
 * Cartão de compra mobile para a tela de auditoria, alinhado ao design do `PixTransacaoCard`.
 * Exibe o valor nominal bruto da compra, bloco limpo de vendedor e status, e rifas no rodapé.
 *
 * @param {AuditoriaComprasCardProps} props - Propriedades do cartão.
 * @returns {JSX.Element} Card responsivo e memoizado.
 */
export const AuditoriaCompraCard = memo(function AuditoriaCompraCard({
  compra,
  onVerComprovante,
  onEditar,
  onVerDetalhes,
  onReenviarEmailComprovante,
  reenviandoEmailComprovante = false,
  onAceitar,
  onNegar,
  processandoAcaoId,
  termoBusca,
  somenteBilheteExato = false,
}: AuditoriaComprasCardProps) {
  const corBorda = obterCorBordaStatus(compra.status);
  const { visiveis: bilhetesVisiveis, ocultos: bilhetesOcultos } =
    organizarChipsBilhetesVisiveis(compra.bilhetes, termoBusca, 6);

  return (
    <Paper
      elevation={0}
      data-testid={`auditoria-compra-${compra.id}`}
      onClick={() => onVerDetalhes(compra)}
      sx={{
        ...surfaces.paperComSombra,
        p: 1.75,
        borderLeft: `4px solid ${corBorda}`,
        cursor: "pointer",
        transition: "background-color 140ms ease",
        "&:hover": {
          bgcolor: "rgba(6, 61, 49, 0.02)",
        },
      }}
    >
      <Stack spacing={1.35}>
        {/* Topo: Comprador + Data/Telefone à esquerda | Valor Bruto à direita */}
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="flex-start"
          spacing={1}
        >
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              sx={{
                color: colors.pretoEsverdeado,
                fontWeight: 950,
                fontSize: "1.02rem",
                lineHeight: 1.18,
                wordBreak: "break-word",
              }}
            >
              {compra.compradorNome}
            </Typography>
            <Typography
              sx={{
                color: colors.cinzaTexto,
                fontSize: "0.78rem",
                mt: 0.35,
                lineHeight: 1.25,
              }}
            >
              {formatarDataCurta(compra.dataReserva)}
              {compra.compradorTelefone
                ? ` • ${mascararTelefoneLgpd(compra.compradorTelefone)}`
                : ""}
            </Typography>
            {compra.compradorEmail && (
              <Typography
                sx={{
                  color: colors.cinzaTexto,
                  fontSize: "0.75rem",
                  mt: 0.2,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {mascararEmailLgpd(compra.compradorEmail)}
              </Typography>
            )}
          </Box>

          <Box sx={{ textAlign: "right", flexShrink: 0 }}>
            <Typography
              sx={{
                color:
                  normalizarTexto(compra.status) === "pago"
                    ? colors.verdeEscuro
                    : colors.alertaTexto,
                fontWeight: 950,
                fontSize: "1.24rem",
                lineHeight: 1,
                whiteSpace: "nowrap",
              }}
            >
              {formatarMoeda(compra.valorTotal)}
            </Typography>
            <Typography
              sx={{
                color: colors.cinzaTexto,
                fontSize: "0.74rem",
                fontWeight: 700,
                mt: 0.35,
              }}
            >
              {compra.bilhetes.length} rifa(s) • {origemLabelAuditoria(compra.origem)}
            </Typography>
          </Box>
        </Stack>

        {/* Bloco Central (Estilo PixTransacaoCard): Vendedor responsável + Chips de Status/Origem */}
        <Box
          sx={{
            ...surfaces.fundoVerdeClaro,
            p: 1.25,
            borderRadius: 2.25,
            border: "1px solid rgba(6, 61, 49, 0.12)",
          }}
        >
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="flex-start"
            spacing={1}
            flexWrap="wrap"
            useFlexGap
          >
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography sx={{ ...typography.label, fontWeight: 850 }}>
                Vendedor responsável
              </Typography>
              <Typography
                sx={{
                  color: colors.pretoEsverdeado,
                  fontWeight: 850,
                  fontSize: "0.92rem",
                  mt: 0.25,
                  lineHeight: 1.25,
                  wordBreak: "break-word",
                }}
              >
                {compra.vendedorNome}
              </Typography>
            </Box>

            {compra.correcaoPendente && (
              <AuditoriaCorrecaoChip pendente={compra.correcaoPendente} />
            )}
          </Stack>
        </Box>

        {/* Rodapé: Rifas em linha livre + Barra dedicada de ações confortáveis */}
        <Stack spacing={1.1}>
          <Stack
            direction="row"
            spacing={0.5}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            sx={{ minWidth: 0 }}
          >
            {bilhetesVisiveis.map((bilhete) => {
              const destaqueBusca = bilheteCorrespondeBusca(
                bilhete,
                termoBusca,
                somenteBilheteExato,
              );
              return (
                <Chip
                  key={bilhete}
                  label={bilhete}
                  size="small"
                  sx={{
                    ...components.chipBilhete,
                    height: 24,
                    fontSize: "0.74rem",
                    borderRadius: 1.5,
                    ...(destaqueBusca
                      ? {
                          bgcolor: colors.verdeEscuro,
                          color: colors.branco,
                          border: `1px solid ${colors.verdeEscuro}`,
                          fontWeight: 900,
                        }
                      : {
                          border: "1px solid rgba(6, 61, 49, 0.14)",
                        }),
                  }}
                />
              );
            })}
            {bilhetesOcultos > 0 && (
              <Chip
                label={`+${bilhetesOcultos}`}
                size="small"
                sx={{
                  ...components.chipBilhete,
                  height: 24,
                  fontSize: "0.72rem",
                  borderRadius: 1.5,
                  bgcolor: colors.fundoSuave,
                  color: colors.cinzaTexto,
                  border: "1px solid rgba(6, 61, 49, 0.08)",
                }}
              />
            )}
          </Stack>

          <Box
            onClick={(e) => e.stopPropagation()}
            sx={{
              pt: 1,
              borderTop: "1px solid rgba(2, 27, 22, 0.08)",
            }}
          >
            <AuditoriaCompraActions
              compra={compra}
              variante="mobile"
              onVerComprovante={onVerComprovante}
              onEditar={onEditar}
              onVerDetalhes={onVerDetalhes}
              onReenviarEmailComprovante={onReenviarEmailComprovante}
              reenviandoEmailComprovante={reenviandoEmailComprovante}
            />
          </Box>
        </Stack>
      </Stack>
    </Paper>
  );
});
