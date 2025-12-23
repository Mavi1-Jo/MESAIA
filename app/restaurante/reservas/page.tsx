"use client";

import { useState, useEffect } from "react";
import { supabaseClient } from "@/lib/supabaseClient";

/**
 * Panel de Reservas de Hoy
 * Muestra todas las reservas del día con su estado de pago
 */
export default function ReservasPage() {
  const [reservas, setReservas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [restaurantId, setRestaurantId] = useState(null);

  // Cargar reservas
  useEffect(() => {
    async function cargarReservas() {
      try {
        setLoading(true);
        setError(null);

        // Primero obtener el restaurant_id (por ahora usamos el primero disponible)
        // TODO: En producción, obtener del usuario autenticado
        const { data: restaurants } = await supabaseClient
          .from("restaurants")
          .select("id")
          .eq("is_active", true)
          .limit(1);

        if (!restaurants || restaurants.length === 0) {
          throw new Error("No se encontró ningún restaurante activo");
        }

        const currentRestaurantId = restaurants[0].id;
        setRestaurantId(currentRestaurantId);

        // Obtener todas las mesas con reservas del día de hoy
        const hoy = new Date();
        hoy.setHours(0, 0, 0, 0);
        const manana = new Date(hoy);
        manana.setDate(manana.getDate() + 1);

        const { data: mesasConReservas, error: mesasError } = await supabaseClient
          .from("mesas")
          .select("id, name, reserva_nombre, reserva_hora, reserva_monto, estado_reserva, reserva_confirmada, reserva_expira")
          .eq("restaurant_id", currentRestaurantId)
          .not("reserva_nombre", "is", null)
          .gte("reserva_hora", hoy.toISOString())
          .lt("reserva_hora", manana.toISOString())
          .order("reserva_hora", { ascending: true });

        if (mesasError) {
          throw mesasError;
        }

        setReservas(mesasConReservas || []);
      } catch (err) {
        console.error("Error cargando reservas:", err);
        setError(err instanceof Error ? err.message : "Error al cargar las reservas");
      } finally {
        setLoading(false);
      }
    }

    cargarReservas();

    // Suscribirse a cambios en tiempo real
    const channel = supabaseClient
      .channel("reservas-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "mesas",
          filter: `restaurant_id=eq.${restaurantId || ""}`,
        },
        () => {
          // Recargar reservas cuando hay cambios
          cargarReservas();
        }
      )
      .subscribe();

    return () => {
      supabaseClient.removeChannel(channel);
    };
  }, [restaurantId]);

  const formatearFecha = (fecha: string | null) => {
    if (!fecha) return "-";
    const d = new Date(fecha);
    return d.toLocaleString("es-CL", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatearPrecio = (precio: number | null) => {
    if (!precio) return "$0";
    return `$${precio.toLocaleString("es-CL")}`;
  };

  const getEstadoColor = (estado: string | null, confirmada: boolean | null) => {
    if (confirmada) {
      return "bg-green-500";
    }
    if (estado === "separada") {
      return "bg-yellow-500";
    }
    if (estado === "pagada") {
      return "bg-green-500";
    }
    return "bg-gray-500";
  };

  const getEstadoTexto = (estado: string | null, confirmada: boolean | null) => {
    if (confirmada) {
      return "Pagada";
    }
    if (estado === "separada") {
      return "Separada (Pendiente pago)";
    }
    if (estado === "pagada") {
      return "Pagada";
    }
    return "Desconocido";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold mb-6">Reservas de Hoy</h1>
          <p className="text-slate-400">Cargando reservas...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold mb-6">Reservas de Hoy</h1>
          <div className="bg-red-900/50 border border-red-500 rounded-lg p-4">
            <p className="text-red-200">Error: {error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">Reservas de Hoy</h1>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg transition"
          >
            🔄 Actualizar
          </button>
        </div>

        {reservas.length === 0 ? (
          <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-8 text-center">
            <p className="text-slate-400 text-lg">
              No hay reservas para hoy
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {reservas.map((reserva) => (
              <div
                key={reserva.id}
                className="bg-slate-800/50 border border-slate-700 rounded-lg p-6 hover:border-slate-600 transition"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-white">
                      Mesa {reserva.name}
                    </h3>
                    <p className="text-slate-400 text-sm mt-1">
                      {reserva.reserva_nombre}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold text-white ${getEstadoColor(
                      reserva.estado_reserva,
                      reserva.reserva_confirmada
                    )}`}
                  >
                    {getEstadoTexto(
                      reserva.estado_reserva,
                      reserva.reserva_confirmada
                    )}
                  </span>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Hora de llegada:</span>
                    <span className="text-white font-medium">
                      {formatearFecha(reserva.reserva_hora)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Monto reserva:</span>
                    <span className="text-white font-bold">
                      {formatearPrecio(reserva.reserva_monto)}
                    </span>
                  </div>
                  {reserva.reserva_expira && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Expira:</span>
                      <span className="text-slate-300 text-xs">
                        {formatearFecha(reserva.reserva_expira)}
                      </span>
                    </div>
                  )}
                </div>

                {!reserva.reserva_confirmada && (
                  <div className="mt-4 pt-4 border-t border-slate-700">
                    <p className="text-yellow-400 text-xs">
                      ⏳ Esperando confirmación de pago
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Resumen */}
        {reservas.length > 0 && (
          <div className="mt-8 bg-slate-800/50 border border-slate-700 rounded-lg p-6">
            <h2 className="text-xl font-bold mb-4">Resumen del Día</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-slate-400 text-sm">Total Reservas</p>
                <p className="text-2xl font-bold text-white">{reservas.length}</p>
              </div>
              <div>
                <p className="text-slate-400 text-sm">Pagadas</p>
                <p className="text-2xl font-bold text-green-400">
                  {reservas.filter((r) => r.reserva_confirmada).length}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-sm">Pendientes</p>
                <p className="text-2xl font-bold text-yellow-400">
                  {
                    reservas.filter(
                      (r) => !r.reserva_confirmada && r.estado_reserva === "separada"
                    ).length
                  }
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-sm">Total Recaudado</p>
                <p className="text-2xl font-bold text-white">
                  {formatearPrecio(
                    reservas
                      .filter((r) => r.reserva_confirmada)
                      .reduce((sum, r) => sum + (r.reserva_monto || 0), 0)
                  )}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

