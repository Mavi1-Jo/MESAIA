/**
 * Componente modal para solicitar y aceptar sugerencias de asignación de mesas
 * 
 * Permite al host/recepcionista solicitar una sugerencia de asignación automática
 * y aceptar o rechazar la sugerencia del sistema.
 * 
 * Props:
 *   - restaurantId: ID del restaurante
 *   - tableNumber: Número o identificador de la mesa
 *   - groupSize: Tamaño del grupo de clientes (default: 1)
 *   - preferredZone?: Zona preferida (opcional)
 *   - onDone: Callback cuando se completa la asignación
 *   - onClose: Callback para cerrar el modal
 */
"use client";

import { useState } from "react";

interface AssignModalProps {
  restaurantId: string;
  tableNumber: string;
  groupSize?: number;
  preferredZone?: string;
  onDone?: (result: { accepted: boolean; waiter_id?: string }) => void;
  onClose?: () => void;
}

interface Suggestion {
  waiter_id: string;
  waiter_name: string | null;
  score: number;
  risk: "low" | "medium" | "high";
  zone: string | null;
  explanation: string;
}

export default function AssignModal({
  restaurantId,
  tableNumber,
  groupSize = 1,
  preferredZone,
  onDone,
  onClose
}: AssignModalProps) {
  const [loading, setLoading] = useState(false);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [logId, setLogId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function askAssign() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/assign-table", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurant_id: restaurantId,
          table_number: tableNumber,
          group_size: groupSize,
          preferred_zone: preferredZone
        })
      });

      const json = await res.json();
      setLoading(false);

      if (json.ok && json.suggestion) {
        setSuggestion(json.suggestion);
        setLogId(json.log_id);
      } else {
        setError(json.message || "No se pudo obtener sugerencia");
      }
    } catch (err: any) {
      setLoading(false);
      setError("Error de conexión: " + (err.message || "error desconocido"));
    }
  }

  async function acceptSuggestion() {
    if (!logId) return;

    setLoading(true);
    try {
      const res = await fetch("/api/assign-table/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          log_id: logId,
          accept: true
        })
      });

      const json = await res.json();
      setLoading(false);

      if (json.ok) {
        if (onDone) {
          onDone({
            accepted: true,
            waiter_id: suggestion?.waiter_id
          });
        }
        if (onClose) {
          onClose();
        }
      } else {
        setError(json.message || "Error al confirmar asignación");
      }
    } catch (err: any) {
      setLoading(false);
      setError("Error de conexión: " + (err.message || "error desconocido"));
    }
  }

  function rejectSuggestion() {
    setSuggestion(null);
    setLogId(null);
    setError(null);
    if (onClose) {
      onClose();
    }
  }

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case "low":
        return "text-green-600";
      case "medium":
        return "text-yellow-600";
      case "high":
        return "text-red-600";
      default:
        return "text-gray-600";
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-6 max-w-md w-full mx-4">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-semibold">Asignación Automática</h3>
          {onClose && (
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
              aria-label="Cerrar"
            >
              ✕
            </button>
          )}
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
            {error}
          </div>
        )}

        {!suggestion ? (
          <div>
            <p className="text-sm text-gray-600 mb-4">
              Solicitar sugerencia de asignación para la mesa <strong>{tableNumber}</strong>
              {groupSize > 1 && ` (${groupSize} personas)`}
            </p>
            <button
              onClick={askAssign}
              disabled={loading}
              className="w-full bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {loading ? "Solicitando..." : "Solicitar Sugerencia"}
            </button>
          </div>
        ) : (
          <div>
            <div className="mb-4 p-4 border border-gray-200 rounded-lg bg-gray-50">
              <div className="space-y-2">
                <div>
                  <strong>Mesero sugerido:</strong>{" "}
                  {suggestion.waiter_name || suggestion.waiter_id}
                </div>
                <div>
                  <strong>Score:</strong> {suggestion.score.toFixed(1)}/100
                </div>
                <div>
                  <strong>Riesgo:</strong>{" "}
                  <span className={getRiskColor(suggestion.risk)}>
                    {suggestion.risk === "low" ? "Bajo" : suggestion.risk === "medium" ? "Medio" : "Alto"}
                  </span>
                </div>
                {suggestion.zone && (
                  <div>
                    <strong>Zona:</strong> {suggestion.zone}
                  </div>
                )}
                <div className="mt-3 text-sm text-gray-600 border-t pt-2">
                  {suggestion.explanation}
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={acceptSuggestion}
                disabled={loading}
                className="flex-1 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {loading ? "Confirmando..." : "Aceptar"}
              </button>
              <button
                onClick={rejectSuggestion}
                disabled={loading}
                className="flex-1 bg-gray-200 text-gray-800 px-4 py-2 rounded hover:bg-gray-300 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                Rechazar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

