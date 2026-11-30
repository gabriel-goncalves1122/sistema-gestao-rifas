import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0, // Revalidação silenciosa imediata mantendo cache em memória (gcTime) durante navegação
      gcTime: 10 * 60_000, // 10 minutos no lixo
      retry: 1,
      refetchOnWindowFocus: true, // Atualiza ao retornar para a janela/aba do navegador
    },
    mutations: {
      retry: 0,
    },
  },
});
