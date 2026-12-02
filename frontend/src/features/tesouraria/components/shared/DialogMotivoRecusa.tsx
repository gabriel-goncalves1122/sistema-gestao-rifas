import { ReactNode, useEffect, useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import { colors } from "@/shared/tokens/colors";
import {
  compilarMotivosRecusa,
  MOTIVOS_RECUSA_PADRAO,
} from "@/shared/utils/motivosRecusa";

/**
 * Propriedades do diálogo compartilhado de recusa com suporte a múltiplos motivos.
 */
export interface DialogMotivoRecusaProps {
  /** Controla se o diálogo está aberto. */
  open: boolean;
  /** Título exibido no cabeçalho do diálogo. */
  titulo: string;
  /** Conteúdo descritivo opcional exibido acima dos motivos rápidos. */
  descricao?: ReactNode;
  /** Rótulo acessível do campo de texto complementar/personalizado. */
  labelCampo?: string;
  /** Placeholder do campo de texto livre. */
  placeholderCampo?: string;
  /** Texto do botão de confirmação quando ocioso. */
  textoConfirmar?: string;
  /** Texto exibido no botão enquanto a recusa está sendo enviada. */
  textoSalvando?: string;
  /** Indica se a mutação de recusa está em andamento, bloqueando fechamento/envio duplo. */
  salvando?: boolean;
  /** Largura máxima do modal. */
  maxWidth?: "xs" | "sm";
  /** Callback para fechar o diálogo sem confirmar. */
  onClose: () => void;
  /** Callback chamado com a string consolidada dos motivos selecionados e observação livre. */
  onConfirmar: (motivo: string) => void | Promise<void>;
}

/**
 * Diálogo reutilizável da Tesouraria que permite elencar múltiplos motivos rápidos
 * simultaneamente e opcionalmente complementar com uma observação livre antes de negar.
 *
 * @param {DialogMotivoRecusaProps} props - Estado de abertura, textos e callbacks de ação.
 * @returns {JSX.Element} Diálogo de seleção múltipla de motivos de recusa.
 */
export function DialogMotivoRecusa({
  open,
  titulo,
  descricao,
  labelCampo = "Observação adicional ou outro motivo",
  placeholderCampo = "Opcional se já selecionou acima, ou descreva outro motivo...",
  textoConfirmar = "Confirmar Recusa",
  textoSalvando = "Recusando...",
  salvando = false,
  maxWidth = "sm",
  onClose,
  onConfirmar,
}: DialogMotivoRecusaProps) {
  const [motivosSelecionados, setMotivosSelecionados] = useState<string[]>([]);
  const [observacao, setObservacao] = useState("");

  useEffect(() => {
    if (!open) {
      setMotivosSelecionados([]);
      setObservacao("");
    }
  }, [open]);

  const toggleMotivo = (motivo: string) => {
    setMotivosSelecionados((atuais) =>
      atuais.includes(motivo)
        ? atuais.filter((item) => item !== motivo)
        : [...atuais, motivo],
    );
  };

  const motivoCompilado = compilarMotivosRecusa(motivosSelecionados, observacao);
  const podeConfirmar = !salvando && motivoCompilado.length > 0;

  const handleConfirmar = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!podeConfirmar) return;
    onConfirmar(motivoCompilado);
  };

  return (
    <Dialog
      open={open}
      onClose={salvando ? undefined : onClose}
      maxWidth={maxWidth}
      fullWidth
      onClick={(e) => e.stopPropagation()}
    >
      <DialogTitle sx={{ fontWeight: 800 }}>{titulo}</DialogTitle>

      <DialogContent>
        {descricao && (
          <Typography
            component="div"
            sx={{ mb: 1.5, color: colors.cinzaTexto, fontSize: "0.94rem" }}
          >
            {descricao}
          </Typography>
        )}

        <Box sx={{ mb: 1.75 }}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 0.85 }}
          >
            <Typography
              sx={{
                fontSize: "0.75rem",
                fontWeight: 800,
                color: colors.cinzaTexto,
              }}
            >
              Motivos rápidos (selecione um ou mais):
            </Typography>

            {motivosSelecionados.length > 0 && (
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography
                  sx={{
                    fontSize: "0.72rem",
                    fontWeight: 800,
                    color: colors.alertaTexto,
                  }}
                >
                  {motivosSelecionados.length}{" "}
                  {motivosSelecionados.length === 1 ? "selecionado" : "selecionados"}
                </Typography>
                <Button
                  size="small"
                  onClick={() => setMotivosSelecionados([])}
                  disabled={salvando}
                  sx={{
                    minWidth: 0,
                    p: 0,
                    fontSize: "0.72rem",
                    fontWeight: 800,
                    textTransform: "none",
                    color: colors.cinzaTexto,
                  }}
                >
                  Limpar
                </Button>
              </Stack>
            )}
          </Stack>

          <Stack direction="row" flexWrap="wrap" gap={0.75}>
            {MOTIVOS_RECUSA_PADRAO.map((motivoRapido) => {
              const selecionado = motivosSelecionados.includes(motivoRapido);
              return (
                <Chip
                  key={motivoRapido}
                  label={motivoRapido}
                  size="small"
                  clickable
                  disabled={salvando}
                  icon={
                    selecionado ? (
                      <CheckIcon sx={{ fontSize: 15, color: `${colors.alertaTexto} !important` }} />
                    ) : undefined
                  }
                  aria-pressed={selecionado}
                  onClick={() => toggleMotivo(motivoRapido)}
                  sx={{
                    fontSize: "0.74rem",
                    fontWeight: selecionado ? 850 : 700,
                    bgcolor: selecionado ? colors.alertaFundo : colors.fundoSuave,
                    color: selecionado ? colors.alertaTexto : colors.pretoEsverdeado,
                    border: selecionado
                      ? `1px solid ${colors.alertaTexto}`
                      : `1px solid ${colors.borda}`,
                  }}
                />
              );
            })}
          </Stack>
        </Box>

        <TextField
          autoFocus
          fullWidth
          label={labelCampo}
          value={observacao}
          onChange={(e) => setObservacao(e.target.value)}
          disabled={salvando}
          multiline
          rows={3}
          placeholder={placeholderCampo}
        />
      </DialogContent>

      <DialogActions sx={{ p: 2, pt: 0 }}>
        <Button
          onClick={onClose}
          disabled={salvando}
          sx={{ color: colors.cinzaTexto }}
        >
          Cancelar
        </Button>
        <Button
          onClick={handleConfirmar}
          disabled={!podeConfirmar}
          variant="contained"
          sx={{
            bgcolor: colors.erroTexto,
            color: colors.branco,
            "&:hover": { bgcolor: colors.erroForte },
          }}
        >
          {salvando ? textoSalvando : textoConfirmar}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
