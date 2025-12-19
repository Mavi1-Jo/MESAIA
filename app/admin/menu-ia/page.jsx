"use client";

import { useState } from "react";

export default function MenuIAPage() {
  const [procesando, setProcesando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);
  const [productos, setProductos] = useState([]);

  const generarIA = async (modo) => {
    setProcesando(true);
    setError(null);
    setResultado(null);

    try {
      const res = await fetch("/api/admin/generar-menu-ia", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ modo }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Error al generar contenido IA");
      }

      setResultado(data);

      // Si hay productos actualizados, cargar sus datos para mostrar
      if (data.actualizados && data.actualizados.length > 0) {
        // Aquí podrías hacer una consulta adicional para obtener los detalles
        // Por ahora solo mostramos los nombres que ya tenemos
        setProductos(data.actualizados);
      }
    } catch (err) {
      console.error("Error:", err);
      setError(err.message || "Error desconocido");
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div style={{ padding: 20, maxWidth: 1000, margin: "0 auto" }}>
      <h1 style={{ marginBottom: 10 }}>IA del Menú</h1>
      <p style={{ color: "#666", marginBottom: 30 }}>
        Genera descripciones, tags y textos de upsell para los productos del
        menú usando inteligencia artificial.
      </p>

      {/* Botones de acción */}
      <div
        style={{
          display: "flex",
          gap: 15,
          marginBottom: 30,
          flexWrap: "wrap",
        }}
      >
        <button
          onClick={() => generarIA("todos")}
          disabled={procesando}
          style={{
            padding: "12px 24px",
            background: procesando ? "#ccc" : "#000",
            color: "white",
            border: "none",
            borderRadius: 8,
            cursor: procesando ? "not-allowed" : "pointer",
            fontSize: "1em",
            fontWeight: "bold",
          }}
        >
          {procesando ? "Procesando..." : "Generar/actualizar IA para todos los productos"}
        </button>

        <button
          onClick={() => generarIA("solo_vacios")}
          disabled={procesando}
          style={{
            padding: "12px 24px",
            background: procesando ? "#ccc" : "#4CAF50",
            color: "white",
            border: "none",
            borderRadius: 8,
            cursor: procesando ? "not-allowed" : "pointer",
            fontSize: "1em",
            fontWeight: "bold",
          }}
        >
          {procesando
            ? "Procesando..."
            : "Generar solo para productos sin descripcion_ia"}
        </button>
      </div>

      {/* Mensaje de error */}
      {error && (
        <div
          style={{
            padding: 15,
            background: "#ffebee",
            border: "1px solid #f44336",
            borderRadius: 8,
            color: "#c62828",
            marginBottom: 20,
          }}
        >
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Resultado */}
      {resultado && (
        <div
          style={{
            padding: 20,
            background: "#f5f5f5",
            borderRadius: 8,
            marginBottom: 30,
          }}
        >
          <h2 style={{ marginTop: 0, marginBottom: 15 }}>Resultado</h2>
          <p>
            <strong>Productos procesados:</strong> {resultado.procesados}
          </p>
          <p>
            <strong>Actualizados correctamente:</strong>{" "}
            {resultado.actualizados?.length || 0}
          </p>
          {resultado.errores && resultado.errores.length > 0 && (
            <div style={{ marginTop: 15 }}>
              <strong style={{ color: "#f44336" }}>
                Errores ({resultado.errores.length}):
              </strong>
              <ul style={{ marginTop: 5, paddingLeft: 20 }}>
                {resultado.errores.map((err, idx) => (
                  <li key={idx} style={{ color: "#c62828", marginBottom: 5 }}>
                    <strong>{err.nombre || err.producto_id}:</strong>{" "}
                    {err.motivo}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Tabla de productos actualizados (opcional) */}
      {productos.length > 0 && (
        <div style={{ marginTop: 30 }}>
          <h2 style={{ marginBottom: 15 }}>Productos actualizados</h2>
          <div
            style={{
              overflowX: "auto",
              border: "1px solid #ddd",
              borderRadius: 8,
            }}
          >
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                background: "white",
              }}
            >
              <thead>
                <tr style={{ background: "#f5f5f5" }}>
                  <th
                    style={{
                      padding: 12,
                      textAlign: "left",
                      borderBottom: "2px solid #ddd",
                    }}
                  >
                    Nombre
                  </th>
                  <th
                    style={{
                      padding: 12,
                      textAlign: "left",
                      borderBottom: "2px solid #ddd",
                    }}
                  >
                    ID
                  </th>
                </tr>
              </thead>
              <tbody>
                {productos.map((prod, idx) => (
                  <tr key={idx} style={{ borderBottom: "1px solid #eee" }}>
                    <td style={{ padding: 12 }}>{prod.nombre}</td>
                    <td style={{ padding: 12, fontFamily: "monospace", fontSize: "0.9em" }}>
                      {prod.id}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ marginTop: 10, fontSize: "0.9em", color: "#666" }}>
            Nota: Para ver las descripciones IA generadas, revisa los productos
            en la base de datos o en la vista de cliente.
          </p>
        </div>
      )}
    </div>
  );
}


