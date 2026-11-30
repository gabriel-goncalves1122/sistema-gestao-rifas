import React from "react";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Box, Button, Paper, Stack, Typography } from "@mui/material";

import { colors } from "@/shared/tokens/colors";

/**
 * Propriedades do componente `AppErrorBoundary`.
 */
export interface AppErrorBoundaryProps {
  /** Árvore React protegida contra exceções de renderização. */
  children: React.ReactNode;
  /** Título exibido quando ocorre uma falha inesperada na interface. */
  titulo?: string;
  /** Descrição amigável exibida abaixo do título no estado de erro. */
  descricao?: string;
  /** Modo compacto ideal para uso dentro de modais ou subseções. */
  compacto?: boolean;
  /** Callback opcional acionado ao tentar recuperar sem recarregar a página inteira. */
  onReset?: () => void;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

/**
 * Fronteira de erro (`ErrorBoundary`) compartilhada para impedir tela branca em caso de
 * falhas inesperadas de renderização ou manipulação de DOM por extensões/tradutores.
 */
export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("[AppErrorBoundary] Erro capturado na renderização:", error, info);
  }

  private handleTentarNovamente = () => {
    this.props.onReset?.();
    this.setState({ hasError: false });
  };

  private handleRecarregarPagina = () => {
    this.props.onReset?.();
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const {
      titulo = "Algo deu errado ao exibir esta tela",
      descricao = "Ocorreu uma falha inesperada na interface. Você pode tentar novamente ou atualizar a página.",
      compacto = false,
      onReset,
    } = this.props;

    return (
      <Box
        role="alert"
        sx={{
          minHeight: compacto ? 220 : "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          p: compacto ? 2 : 3,
          bgcolor: compacto ? "transparent" : colors.fundoSuave,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            maxWidth: 460,
            width: "100%",
            p: compacto ? 2.5 : 3.5,
            borderRadius: 3,
            border: `1px solid ${colors.borda}`,
            bgcolor: colors.branco,
            textAlign: "center",
          }}
        >
          <Stack spacing={2} alignItems="center">
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                bgcolor: colors.alertaSuave,
                color: colors.alertaTexto,
              }}
            >
              <ErrorOutlineIcon />
            </Box>

            <Typography
              sx={{
                fontWeight: 900,
                color: colors.pretoEsverdeado,
                fontSize: compacto ? "1.05rem" : "1.2rem",
              }}
            >
              {titulo}
            </Typography>

            <Typography
              sx={{
                color: colors.cinzaTexto,
                fontSize: "0.9rem",
                lineHeight: 1.5,
              }}
            >
              {descricao}
            </Typography>

            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1.25}
              sx={{ width: "100%", justifyContent: "center", pt: 0.5 }}
            >
              {onReset && (
                <Button
                  type="button"
                  variant="outlined"
                  onClick={this.handleTentarNovamente}
                  sx={{
                    borderRadius: 2,
                    textTransform: "none",
                    fontWeight: 800,
                    color: colors.verdeEscuro,
                    borderColor: colors.bordaDestaque,
                  }}
                >
                  Tentar novamente
                </Button>
              )}

              <Button
                type="button"
                variant="contained"
                startIcon={<RefreshIcon />}
                onClick={this.handleRecarregarPagina}
                sx={{
                  borderRadius: 2,
                  textTransform: "none",
                  fontWeight: 800,
                  bgcolor: colors.verdeEscuro,
                  color: colors.branco,
                  "&:hover": { bgcolor: colors.verdeEscuroHover },
                }}
              >
                Recarregar página
              </Button>
            </Stack>
          </Stack>
        </Paper>
      </Box>
    );
  }
}
