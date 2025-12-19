"use client";

import { useEffect, useState } from "react";
import { subscribeToChannel, REALTIME_CHANNEL, EVENT_TYPES } from "@/lib/realtime";

/**
 * Página de notificaciones para administrador
 * Escucha TODOS los eventos del sistema
 */
export default function NotificacionesAdminPage() {
  const [notificaciones, setNotificaciones] = useState([]);
  const [conectado, setConectado] = useState(false);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    const playNotificationSound = () => {
      try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        oscillator.frequency.value = 800;
        oscillator.type = "sine";

        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.2);
      } catch (error) {
        console.error("Error reproduciendo sonido:", error);
      }
    };

    const channel = subscribeToChannel(REALTIME_CHANNEL, {
      onBroadcast: (payload) => {
        const { event, payload: eventPayload } = payload;

        // Admin escucha TODOS los eventos
        playNotificationSound();

        const nuevaNotificacion = {
          id: Date.now() + Math.random(),
          tipo: event,
          datos: eventPayload,
          timestamp: new Date()
        };

        setNotificaciones((prev) => [nuevaNotificacion, ...prev]);

        // Agregar al log
        setLogs((prev) => [
          {
            id: nuevaNotificacion.id,
            evento: event,
            timestamp: nuevaNotificacion.timestamp,
            datos: eventPayload
          },
          ...prev
        ]);

        setTimeout(() => {
          setNotificaciones((prev) =>
            prev.filter((n) => n.id !== nuevaNotificacion.id)
          );
        }, 30000);
      }
    });

    channel.subscribe((status) => {
      setConectado(status === "SUBSCRIBED");
    });

    return () => {
      channel.unsubscribe();
    };
  }, []);

  const getColorByTipo = (tipo) => {
    switch (tipo) {
      case EVENT_TYPES.PEDIDO_NUEVO:
        return "bg-blue-600 border-blue-500";
      case EVENT_TYPES.PEDIDO_LISTO:
        return "bg-green-600 border-green-500";
      case EVENT_TYPES.PAGO_CONFIRMADO:
        return "bg-emerald-600 border-emerald-500";
      case EVENT_TYPES.RESERVA_CONFIRMADA:
        return "bg-purple-600 border-purple-500";
      case EVENT_TYPES.MESA_LIBRE_AUTO:
        return "bg-amber-600 border-amber-500";
      default:
        return "bg-gray-600 border-gray-500";
    }
  };

  const getIconByTipo = (tipo) => {
    switch (tipo) {
      case EVENT_TYPES.PEDIDO_NUEVO:
        return "🆕";
      case EVENT_TYPES.PEDIDO_LISTO:
        return "✅";
      case EVENT_TYPES.PAGO_CONFIRMADO:
        return "💰";
      case EVENT_TYPES.RESERVA_CONFIRMADA:
        return "📅";
      case EVENT_TYPES.MESA_LIBRE_AUTO:
        return "🪑";
      default:
        return "📢";
    }
  };

  const getTituloByTipo = (tipo) => {
    switch (tipo) {
      case EVENT_TYPES.PEDIDO_NUEVO:
        return "Nuevo Pedido";
      case EVENT_TYPES.PEDIDO_LISTO:
        return "Pedido Listo";
      case EVENT_TYPES.PAGO_CONFIRMADO:
        return "Pago Confirmado";
      case EVENT_TYPES.RESERVA_CONFIRMADA:
        return "Reserva Confirmada";
      case EVENT_TYPES.MESA_LIBRE_AUTO:
        return "Mesa Liberada";
      default:
        return "Notificación";
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold mb-2">Notificaciones - Administrador</h1>
          <div className="flex items-center gap-3">
            <div
              className={`w-3 h-3 rounded-full ${
                conectado ? "bg-green-500" : "bg-red-500"
              }`}
            />
            <span className="text-sm text-slate-400">
              {conectado ? "Conectado" : "Desconectado"}
            </span>
            <span className="text-sm text-slate-500">
              | Logs: {logs.length}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Panel de notificaciones */}
          <div>
            <h2 className="text-xl font-semibold mb-4">Notificaciones en Vivo</h2>
            <div className="space-y-4">
              {notificaciones.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <p className="text-lg">No hay notificaciones</p>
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
                          <div className="space-y-1 text-sm">
                            {notif.datos.mesa_nombre && (
                              <p>
                                <span className="font-semibold">Mesa:</span>{" "}
                                {notif.datos.mesa_nombre}
                              </p>
                            )}
                            {notif.datos.total_clp && (
                              <p>
                                <span className="font-semibold">Total:</span>{" "}
                                ${notif.datos.total_clp.toLocaleString("es-CL")}
                              </p>
                            )}
                            {notif.datos.monto_pagado && (
                              <p>
                                <span className="font-semibold">Monto:</span>{" "}
                                ${notif.datos.monto_pagado.toLocaleString("es-CL")}
                              </p>
                            )}
                            {notif.datos.cliente_nombre && (
                              <p>
                                <span className="font-semibold">Cliente:</span>{" "}
                                {notif.datos.cliente_nombre}
                              </p>
                            )}
                          </div>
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

          {/* Panel de logs */}
          <div>
            <h2 className="text-xl font-semibold mb-4">Log de Eventos</h2>
            <div className="bg-slate-900 rounded-xl p-4 max-h-[600px] overflow-y-auto">
              {logs.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <p>No hay eventos registrados</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {logs.slice(0, 50).map((log) => (
                    <div
                      key={log.id}
                      className="border-b border-slate-700 pb-2 text-sm"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-blue-400">
                          {log.evento}
                        </span>
                        <span className="text-xs text-slate-500">
                          {log.timestamp.toLocaleTimeString("es-CL")}
                        </span>
                      </div>
                      <pre className="text-xs text-slate-400 overflow-x-auto">
                        {JSON.stringify(log.datos, null, 2)}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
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

