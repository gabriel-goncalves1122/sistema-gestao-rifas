import BuildCircleIcon from "@mui/icons-material/BuildCircle";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import ReportGmailerrorredIcon from "@mui/icons-material/ReportGmailerrorred";
import { Box, Button, Chip, Paper, Stack, Typography } from "@mui/material";

import { colors } from "@/shared/tokens/colors";
import {
  formatarDataCurta,
  formatarMoeda,
  formatarTelefone,
} from "@/shared/utils/formatadores";
import { parsearMotivosRecusa } from "@/shared/utils/motivosRecusa";
import type { GrupoRifasRecusadas } from "../../types/painelAderido";

/**
 * Propriedades do cartão individual de venda recusada ou pendente de correção cadastral.
 */
export interface CardVendaRecusadaProps {
  /** Grupo consolidado da venda recusada (comprador, motivo, data e bilhetes). */
  grupo: GrupoRifasRecusadas;
  /** Callback acionado ao clicar para abrir o formulário de correção de dados. */
  onAbrirCorrecao: (grupo: GrupoRifasRecusadas) => void;
  /** Callback opcional acionado ao solicitar desistência da venda recusada. */
  onSolicitarDesistencia?: (grupo: GrupoRifasRecusadas) => void;
}

/**
 * Exibe de forma enxuta os detalhes relevantes de um agrupamento de bilhetes recusados:
 * comprador, contato, valor total, motivos elencados, status do comprovante, rifas e ações.
 *
 * @param {CardVendaRecusadaProps} props - Objeto da venda recusada e callbacks de ação.
 * @returns {JSX.Element} Cartão estilizado da venda recusada.
 */
export function CardVendaRecusada({
  grupo,
  onAbrirCorrecao,
  onSolicitarDesistencia,
}: CardVendaRecusadaProps) {
  const motivos = parsearMotivosRecusa(grupo.motivo);
  const valorExibicao = grupo.valorTotal ?? grupo.bilhetes.length * 10;
  const contatoResumo = [
    grupo.telefone ? formatarTelefone(grupo.telefone) : "",
    grupo.email ? grupo.email.trim() : "",
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 1.75, sm: 2.15 },
        borderRadius: 2.25,
        bgcolor: colors.branco,
        border: `1px solid ${colors.borda}`,
        boxShadow:
          "0 14px 34px rgba(2, 27, 22, 0.065), 0 2px 8px rgba(6, 61, 49, 0.04)",
      }}
    >
      <Stack spacing={1.6}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="flex-start"
          gap={1.25}
        >
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              sx={{
                color: colors.pretoEsverdeado,
                fontWeight: 900,
                fontSize: "1rem",
                lineHeight: 1.2,
                overflowWrap: "anywhere",
              }}
            >
              {grupo.comprador}
            </Typography>

            {contatoResumo && (
              <Typography
                sx={{
                  mt: 0.25,
                  color: colors.cinzaTexto,
                  fontWeight: 650,
                  fontSize: "0.78rem",
                  overflowWrap: "anywhere",
                }}
              >
                {contatoResumo}
              </Typography>
            )}

            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" sx={{ mt: 0.5 }}>
              <Typography
                sx={{
                  color: colors.cinzaTexto,
                  fontWeight: 700,
                  fontSize: "0.74rem",
                }}
              >
                {formatarDataCurta(grupo.data)}
              </Typography>

              {grupo.apenasCorrecaoCadastro ? (
                <Chip
                  size="small"
                  label="Correção de cadastro (Pagamento aprovado)"
                  sx={{
                    height: 22,
                    borderRadius: 1.25,
                    bgcolor: "#EAF7EF",
                    color: "#0B5136",
                    border: "1px solid #85C89F",
                    fontWeight: 850,
                    fontSize: "0.7rem",
                  }}
                />
              ) : (
                <Chip
                  size="small"
                  icon={<ReceiptLongIcon sx={{ fontSize: "14px !important" }} />}
                  label={
                    grupo.comprovanteUrl ? "Comprovante enviado" : "Sem comprovante"
                  }
                  sx={{
                    height: 22,
                    borderRadius: 1.25,
                    bgcolor: grupo.comprovanteUrl
                      ? colors.fundoSuave
                      : colors.alertaSuave,
                    color: grupo.comprovanteUrl
                      ? colors.cinzaTexto
                      : colors.alertaTexto,
                    border: `1px solid ${colors.borda}`,
                    fontWeight: 750,
                    fontSize: "0.7rem",
                  }}
                />
              )}
            </Stack>
          </Box>

          <Stack alignItems="flex-end" spacing={0.4} sx={{ flexShrink: 0 }}>
            <Typography
              sx={{
                color: colors.pretoEsverdeado,
                fontWeight: 950,
                fontSize: "0.96rem",
                lineHeight: 1.1,
              }}
            >
              {formatarMoeda(valorExibicao)}
            </Typography>
            <Chip
              size="small"
              label={
                grupo.bilhetes.length === 1
                  ? "1 rifa"
                  : `${grupo.bilhetes.length} rifas`
              }
              sx={{
                height: 24,
                borderRadius: 1.25,
                bgcolor: colors.verdeClaro,
                color: colors.verdeEscuro,
                border: "1px solid rgba(6, 61, 49, 0.12)",
                fontWeight: 850,
                fontSize: "0.72rem",
              }}
            />
          </Stack>
        </Stack>

        <Box
          sx={{
            p: 1.2,
            borderRadius: 1.75,
            bgcolor: colors.alertaSuave,
            border: "1px solid rgba(107, 78, 0, 0.14)",
          }}
        >
          <Stack direction="row" gap={0.9} alignItems="flex-start">
            <ReportGmailerrorredIcon
              fontSize="small"
              sx={{ color: colors.alertaTexto, mt: 0.1 }}
            />
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography
                sx={{
                  color: colors.alertaTexto,
                  fontWeight: 900,
                  fontSize: "0.72rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                {motivos.length > 1
                  ? `Motivos da recusa (${motivos.length})`
                  : "Motivo da recusa"}
              </Typography>

              {motivos.length > 1 ? (
                <Stack component="ul" spacing={0.35} sx={{ mt: 0.45, mb: 0, pl: 2 }}>
                  {motivos.map((item) => (
                    <Typography
                      component="li"
                      key={item}
                      sx={{
                        color: colors.alertaTextoForte,
                        fontWeight: 750,
                        fontSize: "0.86rem",
                        lineHeight: 1.35,
                      }}
                    >
                      {item}
                    </Typography>
                  ))}
                </Stack>
              ) : (
                <Typography
                  sx={{
                    mt: 0.3,
                    color: colors.alertaTextoForte,
                    fontWeight: 750,
                    fontSize: "0.88rem",
                    lineHeight: 1.35,
                  }}
                >
                  {motivos[0] || grupo.motivo}
                </Typography>
              )}
            </Box>
          </Stack>
        </Box>

        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
          <Typography
            sx={{
              color: colors.cinzaTexto,
              fontWeight: 850,
              fontSize: "0.76rem",
            }}
          >
            Rifas:
          </Typography>
          <Stack direction="row" gap={0.5} flexWrap="wrap">
            {grupo.bilhetes.map((b) => (
              <Chip
                key={b}
                size="small"
                label={b}
                sx={{
                  height: 24,
                  borderRadius: 1.25,
                  bgcolor: colors.erroSuave,
                  color: colors.erroTexto,
                  border: `1px solid ${colors.erroBorda}`,
                  fontWeight: 850,
                  fontSize: "0.74rem",
                }}
              />
            ))}
          </Stack>
        </Stack>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <Button
            fullWidth
            variant="contained"
            startIcon={<BuildCircleIcon />}
            onClick={() => onAbrirCorrecao(grupo)}
            sx={{
              flex: 1,
              minHeight: 42,
              borderRadius: 2,
              bgcolor: colors.verdeEscuro,
              fontWeight: 900,
              textTransform: "none",
              "&:hover": {
                bgcolor: colors.pretoEsverdeado,
              },
            }}
          >
            {grupo.apenasCorrecaoCadastro
              ? "Corrigir dados"
              : "Corrigir e reenviar"}
          </Button>

          {!grupo.apenasCorrecaoCadastro && onSolicitarDesistencia && (
            <Button
              variant="outlined"
              color="error"
              aria-label="Desistir da venda / Liberar rifas"
              startIcon={<DeleteOutlineIcon />}
              onClick={() => onSolicitarDesistencia(grupo)}
              sx={{
                minHeight: 42,
                px: 1.75,
                borderRadius: 2,
                fontWeight: 800,
                textTransform: "none",
                borderWidth: 1.5,
                flexShrink: 0,
                "&:hover": {
                  borderWidth: 1.5,
                },
              }}
            >
              Desistir
            </Button>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
}
