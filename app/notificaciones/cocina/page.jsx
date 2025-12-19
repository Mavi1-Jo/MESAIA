"use client";

import { useEffect, useState } from "react";
import { subscribeToChannel, REALTIME_CHANNEL, EVENT_TYPES } from "@/lib/realtime";

/**
 * Página de notificaciones para cocina
 * Escucha eventos: pedido_nuevo, pedido_listo
 */
export default function NotificacionesCocinaPage() {
  const [notificaciones, setNotificaciones] = useState([]);
  const [conectado, setConectado] = useState(false);

  useEffect(() => {
    // Función para reproducir sonido de notificación
    const playNotificationSound = () => {
      try {
        // Crear un beep corto usando Web Audio API
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        oscillator.frequency.value = 800; // Frecuencia del beep
        oscillator.type = "sine";

        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.2);
      } catch (error) {
        console.error("Error reproduciendo sonido:", error);
      }
    };

    // Suscribirse al canal de Realtime
    const channel = subscribeToChannel(REALTIME_CHANNEL, {
      onBroadcast: (payload) => {
        const { event, payload: eventPayload } = payload;

        // Cocina solo escucha pedidos nuevos y pedidos listos
        if (event === EVENT_TYPES.PEDIDO_NUEVO || event === EVENT_TYPES.PEDIDO_LISTO) {
          // Reproducir sonido
          playNotificationSound();

          // Agregar notificación a la lista
          const nuevaNotificacion = {
            id: Date.now() + Math.random(),
            tipo: event,
            datos: eventPayload,
            timestamp: new Date()
          };

          setNotificaciones((prev) => [nuevaNotificacion, ...prev]);

          // Auto-eliminar después de 30 segundos
          setTimeout(() => {
            setNotificaciones((prev) =>
              prev.filter((n) => n.id !== nuevaNotificacion.id)
            );
          }, 30000);
        }
      }
    });

    // Verificar estado de conexión
    channel.subscribe((status) => {
      setConectado(status === "SUBSCRIBED");
    });

    // Cleanup
    return () => {
      channel.unsubscribe();
    };
  }, []);

  // Función para obtener el color según el tipo de evento
  const getColorByTipo = (tipo) => {
    switch (tipo) {
      case EVENT_TYPES.PEDIDO_NUEVO:
        return "bg-blue-600 border-blue-500";
      case EVENT_TYPES.PEDIDO_LISTO:
        return "bg-green-600 border-green-500";
      default:
        return "bg-gray-600 border-gray-500";
    }
  };

  // Función para obtener el ícono según el tipo
  const getIconByTipo = (tipo) => {
    switch (tipo) {
      case EVENT_TYPES.PEDIDO_NUEVO:
        return "🆕";
      case EVENT_TYPES.PEDIDO_LISTO:
        return "✅";
      default:
        return "📢";
    }
  };

  // Función para obtener el título según el tipo
  const getTituloByTipo = (tipo) => {
    switch (tipo) {
      case EVENT_TYPES.PEDIDO_NUEVO:
        return "Nuevo Pedido";
      case EVENT_TYPES.PEDIDO_LISTO:
        return "Pedido Listo";
      default:
        return "Notificación";
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold mb-2">Notificaciones - Cocina</h1>
          <div className="flex items-center gap-3">
            <div
              className={`w-3 h-3 rounded-full ${
                conectado ? "bg-green-500" : "bg-red-500"
              }`}
            />
            <span className="text-sm text-slate-400">
              {conectado ? "Conectado" : "Desconectado"}
            </span>
          </div>
        </div>

        {/* Lista de notificaciones */}
        <div className="space-y-4">
          {notificaciones.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <p className="text-lg">No hay notificaciones</p>
              <p className="text-sm mt-2">
                Las notificaciones aparecerán aquí en tiempo real
              </p>
            </div>
          ) : (
            notificaciones.map((notif) => (
              <div
                key={notif.id}
                className={`border-2 rounded-xl p-4 shadow-lg animate-pulse-once ${getColorByTipo(
                  notif.tipo
                )}`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <span className="text-3xl">{getIconByTipo(notif.tipo)}</span>
                    <div>
                      <h3 className="font-bold text-lg mb-1">
                        {getTituloByTipo(notif.tipo)}
                      </h3>
                      {notif.tipo === EVENT_TYPES.PEDIDO_NUEVO && (
                        <div className="space-y-1 text-sm">
                          <p>
                            <span className="font-semibold">Mesa:</span>{" "}
                            {notif.datos.mesa_nombre || "N/A"}
                          </p>
                          <p>
                            <span className="font-semibold">Total:</span>{" "}
                            ${notif.datos.total_clp?.toLocaleString("es-CL") || "0"}
                          </p>
                          <p>
                            <span className="font-semibold">Items:</span>{" "}
                            {notif.datos.items_count || 0}
                          </p>
                        </div>
                      )}
                      {notif.tipo === EVENT_TYPES.PEDIDO_LISTO && (
                        <div className="space-y-1 text-sm">
                          <p>
                            <span className="font-semibold">Mesa:</span>{" "}
                            {notif.datos.mesa_nombre || "N/A"}
                          </p>
                          <p>
                            <span className="font-semibold">Pedido ID:</span>{" "}
                            {notif.datos.pedido_id?.substring(0, 8) || "N/A"}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-slate-300">
                    {notif.timestamp.toLocaleTimeString("es-CL")}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <style jsx>{`
        @keyframes pulse-once {
          0% {
            opacity: 0.5;
            transform: scale(0.98);
          }
          50% {
            opacity: 1;
            transform: scale(1.02);
          }
          100% {
            opacity: 1;
            transform: scale(1);
          }
        }
        .animate-pulse-once {
          animation: pulse-once 0.5s ease-out;
        }
      `}</style>
    </div>
  );
}

