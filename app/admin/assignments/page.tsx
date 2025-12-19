/**
 * Página de administración para gestionar asignaciones de mesas
 * 
 * Muestra el historial de asignaciones, permite ver logs y reasignar mesas
 * manualmente cuando sea necesario.
 */
"use client";

import { useEffect, useState } from "react";

interface AssignmentLog {
  id: string;
  restaurant_id: string;
  table_number: string;
  group_size: number;
  suggested_waiter: string;
  suggested_zone: string | null;
  score: number;
  accepted: boolean | null;
  decided_by: string | null;
  decision_at: string | null;
  created_at: string;
  context?: any;
}

export default function AdminAssignments() {
  const [logs, setLogs] = useState<AssignmentLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reassigning, setReassigning] = useState<string | null>(null);
  const [restaurantFilter, setRestaurantFilter] = useState<string>("");

  useEffect(() => {
    fetchLogs();
  }, [restaurantFilter]);

  async function fetchLogs() {
    setLoading(true);
    setError(null);
    try {
      const url = restaurantFilter
        ? `/api/admin/assignments/logs?restaurant_id=${restaurantFilter}`
        : "/api/admin/assignments/logs";
      const res = await fetch(url);
      const json = await res.json();

      if (json.ok) {
        setLogs(json.data || []);
      } else {
        setError(json.message || "Error al cargar logs");
      }
    } catch (err: any) {
      setError("Error de conexión: " + (err.message || "error desconocido"));
    } finally {
      setLoading(false);
    }
  }

  async function reassign(logId: string) {
    const newWaiterId = prompt("Ingrese el ID del nuevo mesero:");
    if (!newWaiterId || !newWaiterId.trim()) {
      return;
    }

    setReassigning(logId);
    try {
      const res = await fetch("/api/admin/assignments/reassign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          log_id: logId,
          new_waiter_id: newWaiterId.trim()
        })
      });

      const json = await res.json();
      if (json.ok) {
        alert("Reasignación exitosa");
        fetchLogs();
      } else {
        alert("Error: " + (json.message || "error desconocido"));
      }
    } catch (err: any) {
      alert("Error de conexión: " + (err.message || "error desconocido"));
    } finally {
      setReassigning(null);
    }
  }

  const getStatusBadge = (accepted: boolean | null) => {
    if (accepted === null) {
      return <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">Pendiente</span>;
    } else if (accepted) {
      return <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">Aceptada</span>;
    } else {
      return <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs">Rechazada</span>;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return "text-green-600";
    if (score >= 40) return "text-yellow-600";
    return "text-red-600";
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Historial de Asignaciones</h1>
          <p className="text-gray-600 mt-2">
            Gestiona y revisa las asignaciones automáticas de mesas a meseros
          </p>
        </div>

        <div className="mb-4 flex gap-4 items-center">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Filtrar por Restaurant ID
            </label>
            <input
              type="text"
              value={restaurantFilter}
              onChange={(e) => setRestaurantFilter(e.target.value)}
              placeholder="UUID del restaurante (opcional)"
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={fetchLogs}
            className="mt-6 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Actualizar
          </button>
        </div>

        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center py-12">
            <p className="text-gray-500">Cargando logs...</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <p className="text-gray-500">No hay logs de asignaciones disponibles</p>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Fecha
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Mesa
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Grupo
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Mesero Sugerido
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Score
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Estado
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(log.created_at).toLocaleString("es-CL")}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {log.table_number}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {log.group_size} {log.group_size === 1 ? "persona" : "personas"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {log.suggested_waiter}
                        {log.suggested_zone && (
                          <span className="ml-2 text-xs text-gray-400">
                            ({log.suggested_zone})
                          </span>
                        )}
                      </td>
                      <td className={`px-6 py-4 whitespace-nowrap text-sm font-semibold ${getScoreColor(log.score)}`}>
                        {log.score?.toFixed(1) || "N/A"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(log.accepted)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <button
                          onClick={() => reassign(log.id)}
                          disabled={reassigning === log.id}
                          className="px-3 py-1 bg-yellow-500 text-white rounded hover:bg-yellow-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
                        >
                          {reassigning === log.id ? "Reasignando..." : "Reasignar"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}