// ============================================================================
// ARQUIVO: frontend/src/features/aderidos/AbaRecusadas.tsx
// ============================================================================
import { useEffect, useRef, useState } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { Box, Button, Stack, Typography } from "@mui/material";

import { colors } from "@/shared/tokens/colors";
import { CardVendaRecusada } from "./components/recusadas/CardVendaRecusada";
import { DialogConfirmarDesistencia } from "./components/recusadas/DialogConfirmarDesistencia";
import type { GrupoRifasRecusadas } from "./types/painelAderido";

/**
 * Propriedades da aba de listagem e correção de vendas recusadas do aderido.
 */
export interface AbaRecusadasProps {
  /** Lista de grupos de vendas recusadas ou com correção cadastral pendente. */
  gruposRecusados: GrupoRifasRecusadas[];
  /** Callback para retornar à visualização principal de rifas. */
  onVoltar: () => void;
  /** Callback acionado ao clicar para corrigir dados de uma venda recusada. */
  onAbrirCorrecao: (grupo: GrupoRifasRecusadas) => void;
  /** Callback opcional acionado para liberar bilhetes desistindo da venda recusada. */
  onDesistirVenda?: (numerosRifas: string[]) => Promise<boolean | void> | void;
}

/**
 * Renderiza a visão de vendas recusadas permitindo corrigir os dados do comprador
 * ou liberar as rifas de volta para venda mediante confirmação.
 *
 * @param {AbaRecusadasProps} props - Grupos recusados e handlers de navegação e ação.
 * @returns {JSX.Element} Grade de cartões de vendas recusadas e diálogo de confirmação.
 */
export function AbaRecusadas({
  gruposRecusados,
  onVoltar,
  onAbrirCorrecao,
  onDesistirVenda,
}: AbaRecusadasProps) {
  const inicioRef = useRef<HTMLDivElement | null>(null);
  const [grupoParaDesistir, setGrupoParaDesistir] =
    useState<GrupoRifasRecusadas | null>(null);
  const [desistindo, setDesistindo] = useState(false);

  useEffect(() => {
    inicioRef.current?.focus();
  }, []);

  const handleConfirmarDesistencia = async () => {
    if (!grupoParaDesistir || !onDesistirVenda) return;
    setDesistindo(true);
    try {
      await onDesistirVenda(grupoParaDesistir.bilhetes);
      setGrupoParaDesistir(null);
    } finally {
      setDesistindo(false);
    }
  };

  const totalRifas = gruposRecusados.reduce(
    (soma, grupo) => soma + grupo.bilhetes.length,
    0,
  );

  return (
    <Box ref={inicioRef} tabIndex={-1} sx={{ outline: "none" }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", sm: "flex-start" }}
        gap={1.5}
        sx={{ mb: 3 }}
      >
        <Stack
          sx={{
            pl: { xs: 1.35, md: 1.75 },
            borderLeft: {
              xs: `4px solid ${colors.verdeMedio}`,
              md: `5px solid ${colors.verdeMedio}`,
            },
            gap: 0.45,
            minWidth: 0,
          }}
        >
          <Typography
            component="h1"
            sx={{
              color: colors.pretoEsverdeado,
              fontWeight: 950,
              letterSpacing: 0,
              lineHeight: 1.08,
              fontSize: { xs: "1.38rem", sm: "1.55rem", md: "1.72rem" },
            }}
          >
            Vendas recusadas
          </Typography>

          <Typography
            sx={{
              color: colors.cinzaTexto,
              fontWeight: 700,
              lineHeight: 1.4,
              fontSize: { xs: "0.88rem", sm: "0.94rem" },
            }}
          >
            {gruposRecusados.length === 0
              ? "Nenhuma pendência para revisar."
              : `${gruposRecusados.length} ${gruposRecusados.length === 1 ? "venda" : "vendas"} • ${totalRifas} ${totalRifas === 1 ? "rifa" : "rifas"} para revisar`}
          </Typography>
        </Stack>

        <Button
          variant="text"
          startIcon={<ArrowBackIcon />}
          onClick={onVoltar}
          sx={{
            alignSelf: { xs: "flex-start", sm: "center" },
            color: colors.verdeEscuro,
            fontWeight: 850,
            textTransform: "none",
            borderRadius: 2,
            px: 1.25,
            "&:hover": {
              bgcolor: colors.verdeClaro,
            },
          }}
        >
          Voltar às rifas
        </Button>
      </Stack>

      {gruposRecusados.length === 0 ? (
        <Box
          sx={{
            p: 3,
            borderRadius: 2.5,
            bgcolor: colors.branco,
            border: `1px solid ${colors.borda}`,
            textAlign: "center",
          }}
        >
          <Typography sx={{ fontWeight: 850, color: colors.pretoEsverdeado, mb: 0.5 }}>
            Tudo em dia por aqui
          </Typography>
          <Typography variant="body2" sx={{ color: colors.cinzaTexto, mb: 2 }}>
            Não há nenhuma venda recusada ou com correção pendente no momento.
          </Typography>
          <Button
            variant="contained"
            onClick={onVoltar}
            sx={{
              bgcolor: colors.verdeEscuro,
              fontWeight: 850,
              textTransform: "none",
              borderRadius: 2,
              "&:hover": { bgcolor: colors.pretoEsverdeado },
            }}
          >
            Voltar às rifas
          </Button>
        </Box>
      ) : (
        <Box
          display="grid"
          gridTemplateColumns="repeat(auto-fill, minmax(310px, 1fr))"
          gap={2.5}
        >
          {gruposRecusados.map((grupo, idx) => (
            <CardVendaRecusada
              key={idx}
              grupo={grupo}
              onAbrirCorrecao={onAbrirCorrecao}
              onSolicitarDesistencia={
                onDesistirVenda ? setGrupoParaDesistir : undefined
              }
            />
          ))}
        </Box>
      )}

      <DialogConfirmarDesistencia
        grupo={grupoParaDesistir}
        desistindo={desistindo}
        onClose={() => setGrupoParaDesistir(null)}
        onConfirmar={handleConfirmarDesistencia}
      />
    </Box>
  );
}
