"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Componente interno que usa useSearchParams
 */
function PagosRetornoContent() {
  const searchParams = useSearchParams();
  const [mensaje, setMensaje] = useState("Pago en proceso de confirmación...");
  const [mostrarDetalles, setMostrarDetalles] = useState(false);

  useEffect(() => {
    // Flow puede enviar parámetros en la URL
    const token = searchParams?.get("token");
    const status = searchParams?.get("status");

    if (status === "2") {
      setMensaje("¡Pago confirmado exitosamente!");
    } else if (status === "3") {
      setMensaje("El pago fue rechazado. Por favor, intenta nuevamente.");
    } else if (status === "4") {
      setMensaje("El pago fue anulado.");
    }

    // Mostrar detalles después de 3 segundos si hay token
    if (token) {
      setTimeout(() => {
        setMostrarDetalles(true);
      }, 3000);
    }
  }, [searchParams]);

  return (
    <div
      style={{
        padding: "40px 20px",
        maxWidth: 600,
        margin: "0 auto",
        textAlign: "center",
      }}
    >
      <div
        style={{
          background: "#f5f5f5",
          border: "2px solid #ddd",
          borderRadius: 12,
          padding: 40,
        }}
      >
        <h1 style={{ fontSize: "1.5em", marginBottom: 20, color: "#333" }}>
          {mensaje}
        </h1>
        <p style={{ color: "#666", marginBottom: 20 }}>
          Por favor, espera mientras confirmamos tu pago con el servidor.
        </p>
        <p style={{ color: "#999", fontSize: "0.9em" }}>
          Esta página se actualizará automáticamente cuando recibamos la
          confirmación.
        </p>

        {mostrarDetalles && searchParams?.get("token") && (
          <div
            style={{
              marginTop: 30,
              padding: 15,
              background: "#fff",
              borderRadius: 8,
              border: "1px solid #ddd",
            }}
          >
            <p style={{ fontSize: "0.85em", color: "#666" }}>
              Token de pago: {searchParams.get("token")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Página de retorno después del pago en Flow.cl
 * Flow redirige al cliente aquí después de completar el proceso de pago
 */
export default function PagosRetornoPage() {
  return (
    <Suspense fallback={
      <div style={{ padding: "40px 20px", maxWidth: 600, margin: "0 auto", textAlign: "center" }}>
        <p>Cargando...</p>
      </div>
    }>
      <PagosRetornoContent />
    </Suspense>
  );
}

        <div style={{ marginTop: 30 }}>
          <button
            onClick={() => window.location.href = "/"}
            style={{
              padding: "12px 24px",
              background: "#000",
              color: "white",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
              fontSize: "1em",
            }}
          >
            Volver al inicio
          </button>
        </div>
      </div>
    </div>
  );
}

