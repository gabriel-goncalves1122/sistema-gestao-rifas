// ============================================================================
// ARQUIVO: App.tsx (Raiz da Aplicação React)
// ============================================================================
import { BrowserRouter } from "react-router-dom";
import { AppErrorBoundary } from "@/shared/components/AppErrorBoundary";
import { AppRoutes } from "./routes"; // Remova o .tsx do final no import (boa prática)

// ----------------------------------------------------------------------------
// COMPONENTE PRINCIPAL
// ----------------------------------------------------------------------------
// O App é o ponto de entrada de todo o frontend. O seu único papel aqui é
// abraçar a aplicação com o "BrowserRouter" dentro de uma fronteira de erro global.
function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppErrorBoundary>
  );
}

export default App;
