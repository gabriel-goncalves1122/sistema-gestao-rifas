// ============================================================================
// COMPONENTE: ModalCorrecaoRecusa
//
// Modal para correcao de dados de vendas recusadas pela tesouraria.
// Permite editar nome, email e telefone do comprador e reenviar.
// ============================================================================
import { useState, useEffect } from "react";
import {
  Checkbox,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  TextField,
  Box,
  Alert,
  IconButton,
  FormControlLabel,
  Stack,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import EditIcon from "@mui/icons-material/Edit";

import {
  DadosCorrecaoRecusa,
  GrupoRifasRecusadas,
} from "./types/painelAderido";
import { CheckoutComprovanteUpload } from "./components/checkout/CheckoutComprovanteUpload";
import { formatarMoeda, formatarTelefone } from "@/shared/utils/formatadores";
import { parsearMotivosRecusa } from "@/shared/utils/motivosRecusa";
import { ResultadoValidacaoArquivo } from "@/shared/utils/validadorComprovante";

interface ModalCorrecaoRecusaProps {
  open: boolean;
  onClose: () => void;
  grupoRecusado: GrupoRifasRecusadas | null;
  onCorrigirDados: (
    numeros: string[],
    dadosAtualizados: DadosCorrecaoRecusa,
  ) => Promise<boolean>;
}

export function ModalCorrecaoRecusa({
  open,
  onClose,
  grupoRecusado,
  onCorrigirDados,
}: ModalCorrecaoRecusaProps) {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [arquivoComprovante, setArquivoComprovante] = useState<File | null>(null);
  const [validacaoComprovante, setValidacaoComprovante] =
    useState<ResultadoValidacaoArquivo | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [dadosVerificados, setDadosVerificados] = useState(false);

  useEffect(() => {
    if (grupoRecusado) {
      setNome(grupoRecusado.comprador || "");
      setEmail(grupoRecusado.email || "");
      setTelefone(formatarTelefone(grupoRecusado.telefone || ""));
      setArquivoComprovante(null);
      setValidacaoComprovante(null);
      setErro(null);
      setDadosVerificados(false);
    }
  }, [grupoRecusado, open]);

  if (!grupoRecusado) return null;

  const handleArquivoValido = (
    arquivo: File | null,
    resultado: ResultadoValidacaoArquivo | null,
  ) => {
    setArquivoComprovante(arquivo);
    setValidacaoComprovante(resultado);
    setErro(null);
  };

  const handleSubmeter = async () => {
    if (!nome.trim() || !telefone.trim()) {
      setErro("Informe nome e telefone para enviar a correção.");
      return;
    }

    if (!dadosVerificados) {
      setErro("Confirme que os dados foram verificados antes de reenviar.");
      return;
    }

    setEnviando(true);
    setErro(null);

    try {
      const sucesso = await onCorrigirDados(grupoRecusado.bilhetes, {
        nome: nome.trim(),
        email: email.trim(),
        telefone,
        ...(arquivoComprovante
          ? {
              arquivoComprovante,
              hashComprovante: validacaoComprovante?.hashSha256 ?? null,
              mimeTypeComprovante: validacaoComprovante?.mimeDetectado,
            }
          : {}),
      });

      if (!sucesso) {
        setErro(
          "Correção de dados indisponível no momento. Tente novamente mais tarde.",
        );
        return;
      }

      onClose();
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error("Erro ao corrigir dados:", error);
      }

      setErro(
        "Correcao de dados indisponivel no momento. Tente novamente mais tarde.",
      );
    } finally {
      setEnviando(false);
    }
  };

  const handleTelefoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTelefone(formatarTelefone(e.target.value));
  };
  const motivos = parsearMotivosRecusa(grupoRecusado.motivo);
  const valorExibicao =
    grupoRecusado.valorTotal ?? grupoRecusado.bilhetes.length * 10;

  return (
    <Dialog
      open={open}
      onClose={enviando ? undefined : onClose}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle
        sx={{
          bgcolor: "#FFFFFF",
          color: "#021B16",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: "1px solid rgba(2, 27, 22, 0.10)",
        }}
      >
        <Typography variant="h6" component="div" fontWeight="bold">
          {grupoRecusado.apenasCorrecaoCadastro
            ? "Corrigir dados"
            : "Corrigir e reenviar"}
        </Typography>
        <IconButton
          onClick={onClose}
          disabled={enviando}
          sx={{ color: "#063D31" }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Alert
          severity="warning"
          sx={{
            mb: 2,
            borderRadius: 2,
            bgcolor: "#FFF7E0",
            color: "#6B4E00",
            "& .MuiAlert-icon": {
              color: "#6B4E00",
            },
          }}
        >
          <Typography fontWeight={900} sx={{ mb: 0.4, fontSize: "0.86rem" }}>
            {motivos.length > 1 ? "Por que foi recusada?" : "Por que foi recusada?"}
          </Typography>

          {motivos.length > 1 ? (
            <Stack component="ul" spacing={0.35} sx={{ mt: 0.25, mb: 0, pl: 2 }}>
              {motivos.map((item) => (
                <Typography component="li" variant="body2" key={item}>
                  {item}
                </Typography>
              ))}
            </Stack>
          ) : (
            <Typography variant="body2" sx={{ mb: 0 }}>
              {motivos[0] || grupoRecusado.motivo}
            </Typography>
          )}
        </Alert>

        <Typography variant="subtitle2" color="text.secondary" gutterBottom>
          Rifas: {grupoRecusado.bilhetes.join(", ")} • Valor: {formatarMoeda(valorExibicao)}
        </Typography>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 2 }}>
          <TextField
            label="Nome do Comprador"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            fullWidth
            size="small"
          />
          <TextField
            label="E-mail (Opcional)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            fullWidth
            size="small"
          />
          <TextField
            label="Telefone do Comprador"
            value={telefone}
            onChange={handleTelefoneChange}
            fullWidth
            size="small"
            placeholder="(XX) XXXXX-XXXX"
            slotProps={{
              htmlInput: { maxLength: 15 },
            }}
          />

          {!grupoRecusado.apenasCorrecaoCadastro && (
            <Box>
              <CheckoutComprovanteUpload
                arquivoSelecionado={arquivoComprovante}
                onArquivoValido={handleArquivoValido}
                disabled={enviando}
                label="Novo comprovante de pagamento (opcional)"
                textoBotao="Anexar novo comprovante"
              />
              {grupoRecusado.comprovanteUrl && !arquivoComprovante && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mt: 0.75 }}
                >
                  Já existe um comprovante enviado. Se não anexar outro, o anterior será mantido.
                </Typography>
              )}
            </Box>
          )}

          <FormControlLabel
            control={
              <Checkbox
                checked={dadosVerificados}
                onChange={(event) => setDadosVerificados(event.target.checked)}
                sx={{
                  color: "#063D31",
                  "&.Mui-checked": {
                    color: "#063D31",
                  },
                }}
              />
            }
            label="Verifiquei os dados"
            sx={{
              color: "#021B16",
              "& .MuiFormControlLabel-label": {
                fontWeight: 800,
              },
            }}
          />

          {erro && (
            <Alert severity="error" sx={{ borderRadius: 2 }}>
              {erro}
            </Alert>
          )}
        </Box>
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} color="inherit" disabled={enviando}>
          Cancelar
        </Button>
        <Button
          onClick={handleSubmeter}
          variant="contained"
          startIcon={<EditIcon />}
          disabled={
            enviando || !nome.trim() || !telefone.trim() || !dadosVerificados
          }
          sx={{
            bgcolor: "#063D31",
            "&:hover": {
              bgcolor: "#021B16",
            },
          }}
        >
          {enviando ? "Enviando..." : "Corrigir e Reenviar"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
