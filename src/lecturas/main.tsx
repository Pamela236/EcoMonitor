import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PaginaLecturas } from "./PaginaLecturas";
import "../styles.css";

const clienteDatos = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: true } } });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={clienteDatos}>
      <PaginaLecturas />
    </QueryClientProvider>
  </StrictMode>,
);
