import { DialogMotivoRecusa } from "../../shared/DialogMotivoRecusa";
import { TransacaoTesouraria } from "../../../types/auditoriaCompras";

interface AuditoriaCompraRecusaDialogProps {
  compra: TransacaoTesouraria | null;
  salvando: boolean;
  onClose: () => void;
  onConfirmar: (compra: TransacaoTesouraria, motivo: string) => void;
}

export function AuditoriaCompraRecusaDialog({
  compra,
  salvando,
  onClose,
  onConfirmar,
}: AuditoriaCompraRecusaDialogProps) {
  if (!compra) return null;

  return (
    <DialogMotivoRecusa
      open={Boolean(compra)}
      titulo="Recusar Compra"
      descricao={
        <>
          Informe os motivos da recusa para a compra de{" "}
          <b>{compra.compradorNome || compra.id}</b>:
        </>
      }
      labelCampo="Motivo da Recusa"
      textoConfirmar="Recusar"
      textoSalvando="Recusando..."
      salvando={salvando}
      onClose={onClose}
      onConfirmar={(motivoCompilado) => onConfirmar(compra, motivoCompilado)}
    />
  );
}
