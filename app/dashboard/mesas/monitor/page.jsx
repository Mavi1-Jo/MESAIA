"use client";

import { useState, useEffect } from "react";
import { supabaseClient } from "@/lib/supabaseClient";

export default function MesasMonitorPage() {
  const [mesas, setMesas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [restaurantId, setRestaurantId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // Cargar restaurant_id del usuario
  useEffect(() => {
    async function cargarRestaurant() {
      try {
        const { data, error } = await supabase
          .from("restaurants")
          .select("id")
          .eq("is_active", true)
          .limit(1)
          .maybeSingle();

        if (data) {
          setRestaurantId(data.id);
        }
      } catch (err) {
        console.error("Error cargando restaurante:", err);
      }
    }

    cargarRestaurant();
  }, []);

  // Cargar mesas cuando cambia restaurantId
  useEffect(() => {
    if (restaurantId) {
      cargarMesas();
      // Refrescar cada 10 segundos
      const interval = setInterval(cargarMesas, 10000);
      return () => clearInterval(interval);
    }
  }, [restaurantId]);

  async function cargarMesas() {
    if (!restaurantId) return;

    setRefreshing(true);
    try {
      // Obtener todas las mesas del restaurante
      const { data: mesasData, error: mesasError } = await supabase
        .from("mesas")
        .select("id, name, is_active, bloqueada, restaurant_id")
        .eq("restaurant_id", restaurantId)
        .order("name");

      if (mesasError) throw mesasError;

      // Para cada mesa, obtener información adicional
      const mesasCompletas = await Promise.all(
        (mesasData || []).map(async (mesa) => {
          // Obtener token activo
          const { data: tokenActivo } = await supabase
            .from("mesa_tokens")
            .select("id, token, creado_at")
            .eq("mesa_id", mesa.id)
            .eq("activo", true)
            .order("creado_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          // Contar conexiones activas (últimos 5 minutos)
          const fechaLimite = new Date();
          fechaLimite.setMinutes(fechaLimite.getMinutes() - 5);

          const { data: conexiones } = await supabase
            .from("eventos_riesgo")
            .select("id")
            .eq("mesa_id", mesa.id)
            .eq("tipo", "token_validado")
            .gte("created_at", fechaLimite.toISOString());

          // Obtener eventos de riesgo recientes (últimas 24 horas)
          const fecha24h = new Date();
          fecha24h.setHours(fecha24h.getHours() - 24);

          const { data: eventosRiesgo } = await supabase
            .from("eventos_riesgo")
            .select("id, tipo, nivel_riesgo, created_at")
            .eq("mesa_id", mesa.id)
            .gte("created_at", fecha24h.toISOString())
            .order("created_at", { ascending: false });

          // Contar pedidos activos
          const { data: pedidosActivos } = await supabase
            .from("pedidos")
            .select("id")
            .eq("mesa_id", mesa.id)
            .in("status", ["draft", "pending", "sent_to_kitchen"]);

          return {
            ...mesa,
            tokenActivo,
            conexionesActivas: conexiones?.length || 0,
            eventosRiesgo: eventosRiesgo || [],
            pedidosActivos: pedidosActivos?.length || 0,
            nivelRiesgo: calcularNivelRiesgo(eventosRiesgo || []),
          };
        })
      );

      setMesas(mesasCompletas);
      setError(null);
    } catch (err) {
      console.error("Error cargando mesas:", err);
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  function calcularNivelRiesgo(eventos) {
    if (!eventos || eventos.length === 0) return "bajo";

    const niveles = eventos.map((e) => e.nivel_riesgo);
    if (niveles.includes("critico")) return "critico";
    if (niveles.includes("alto")) return "alto";
    if (niveles.includes("medio")) return "medio";
    return "bajo";
  }

  async function refrescarQR(mesaId) {
    try {
      const response = await fetch("/api/mesas/refrescar_qr", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer token", // TODO: Usar token real
        },
        body: JSON.stringify({ mesaId }),
      });

      const data = await response.json();

      if (data.ok) {
        alert(`QR refrescado correctamente.\nNuevo token: ${data.token}`);
        cargarMesas();
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      console.error("Error refrescando QR:", err);
      alert("Error al refrescar el QR");
    }
  }

  function getEstadoColor(estado) {
    switch (estado) {
      case "libre":
        return "bg-green-100 text-green-800";
      case "ocupada":
        return "bg-blue-100 text-blue-800";
      case "bloqueada":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  }

  function getRiesgoColor(nivel) {
    switch (nivel) {
      case "critico":
        return "bg-red-600 text-white";
      case "alto":
        return "bg-orange-500 text-white";
      case "medio":
        return "bg-yellow-500 text-white";
      default:
        return "bg-green-500 text-white";
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center">Cargando mesas...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Monitor de Mesas</h1>
            <p className="text-gray-600 mt-1">Estado en tiempo real de todas las mesas</p>
          </div>
          <button
            onClick={cargarMesas}
            disabled={refreshing}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {refreshing ? "Refrescando..." : "🔄 Refrescar"}
          </button>
        </div>

        {error && (
          <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {mesas.map((mesa) => {
            const estado = mesa.bloqueada
              ? "bloqueada"
              : !mesa.is_active
              ? "inactiva"
              : mesa.pedidosActivos > 0
              ? "ocupada"
              : "libre";

            return (
              <div
                key={mesa.id}
                className="bg-white rounded-lg shadow-md p-6 border-l-4 border-blue-500"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900">{mesa.name}</h3>
                    <span
                      className={`inline-block mt-1 px-2 py-1 rounded text-xs font-medium ${getEstadoColor(
                        estado
                      )}`}
                    >
                      {estado.toUpperCase()}
                    </span>
                  </div>
                  {mesa.nivelRiesgo !== "bajo" && (
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium ${getRiesgoColor(
                        mesa.nivelRiesgo
                      )}`}
                    >
                      {mesa.nivelRiesgo.toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Token activo:</span>
                    <span className="font-mono text-xs text-gray-800">
                      {mesa.tokenActivo
                        ? `${mesa.tokenActivo.token.substring(0, 8)}...`
                        : "Sin token"}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-600">Conexiones activas:</span>
                    <span className="font-semibold">{mesa.conexionesActivas}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-600">Pedidos activos:</span>
                    <span className="font-semibold">{mesa.pedidosActivos}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-600">Eventos de riesgo (24h):</span>
                    <span className="font-semibold">{mesa.eventosRiesgo.length}</span>
                  </div>

                  {mesa.tokenActivo && (
                    <div className="text-xs text-gray-500 mt-2">
                      Creado: {new Date(mesa.tokenActivo.creado_at).toLocaleString("es-CL")}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-4 border-t">
                  <button
                    onClick={() => refrescarQR(mesa.id)}
                    className="w-full px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 text-sm"
                  >
                    🔄 Refrescar QR
                  </button>
                </div>

                {mesa.eventosRiesgo.length > 0 && (
                  <div className="mt-4 pt-4 border-t">
                    <div className="text-xs font-semibold text-gray-700 mb-2">
                      Alertas recientes:
                    </div>
                    <div className="space-y-1">
                      {mesa.eventosRiesgo.slice(0, 3).map((evento) => (
                        <div
                          key={evento.id}
                          className="text-xs text-gray-600 bg-gray-50 p-2 rounded"
                        >
                          <span className="font-medium">{evento.tipo}</span> -{" "}
                          <span className="text-gray-500">
                            {new Date(evento.created_at).toLocaleString("es-CL")}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {mesas.length === 0 && !loading && (
          <div className="text-center py-12 text-gray-500">
            No hay mesas registradas para este restaurante.
          </div>
        )}
      </div>
    </div>
  );
}



