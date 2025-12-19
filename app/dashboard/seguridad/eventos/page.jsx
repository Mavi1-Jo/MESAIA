"use client";

import { useState, useEffect } from "react";
import { supabaseClient } from "@/lib/supabaseClient";

export default function EventosSeguridadPage() {
  const [eventos, setEventos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filtros, setFiltros] = useState({
    tipo: "",
    mesa_id: "",
    nivel_riesgo: "",
    fechaDesde: "",
    fechaHasta: "",
  });
  const [mesas, setMesas] = useState([]);
  const [restaurantId, setRestaurantId] = useState(null);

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
    }
  }, [restaurantId]);

  // Cargar eventos cuando cambian los filtros
  useEffect(() => {
    if (restaurantId) {
      cargarEventos();
    }
  }, [filtros, restaurantId]);

  async function cargarMesas() {
    if (!restaurantId) return;

    try {
      const { data, error } = await supabase
        .from("mesas")
        .select("id, name")
        .eq("restaurant_id", restaurantId)
        .order("name");

      if (error) throw error;
      setMesas(data || []);
    } catch (err) {
      console.error("Error cargando mesas:", err);
    }
  }

  async function cargarEventos() {
    if (!restaurantId) return;

    setLoading(true);
    try {
      let query = supabase
        .from("eventos_riesgo")
        .select("*, mesas(id, name, restaurant_id)")
        .order("created_at", { ascending: false })
        .limit(500);

      // Filtrar por restaurante (a través de mesas)
      const { data: mesasRestaurant } = await supabase
        .from("mesas")
        .select("id")
        .eq("restaurant_id", restaurantId);

      const mesaIds = mesasRestaurant?.map((m) => m.id) || [];
      if (mesaIds.length > 0) {
        query = query.in("mesa_id", mesaIds);
      } else {
        query = query.eq("mesa_id", -1); // No hay mesas, no hay eventos
      }

      // Aplicar filtros
      if (filtros.tipo) {
        query = query.eq("tipo", filtros.tipo);
      }

      if (filtros.mesa_id) {
        query = query.eq("mesa_id", filtros.mesa_id);
      }

      if (filtros.nivel_riesgo) {
        query = query.eq("nivel_riesgo", filtros.nivel_riesgo);
      }

      if (filtros.fechaDesde) {
        query = query.gte("created_at", `${filtros.fechaDesde}T00:00:00.000Z`);
      }

      if (filtros.fechaHasta) {
        query = query.lte("created_at", `${filtros.fechaHasta}T23:59:59.999Z`);
      }

      const { data, error } = await query;

      if (error) throw error;

      setEventos(data || []);
      setError(null);
    } catch (err) {
      console.error("Error cargando eventos:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function exportarCSV() {
    if (eventos.length === 0) {
      alert("No hay eventos para exportar");
      return;
    }

    // Encabezados CSV
    const headers = [
      "ID",
      "Fecha",
      "Mesa",
      "Tipo",
      "Nivel de Riesgo",
      "Detalle",
    ];

    // Filas CSV
    const rows = eventos.map((evento) => {
      let detalle = "";
      try {
        const detalleObj = JSON.parse(evento.detalle || "{}");
        detalle = JSON.stringify(detalleObj);
      } catch (e) {
        detalle = evento.detalle || "";
      }

      return [
        evento.id,
        new Date(evento.created_at).toLocaleString("es-CL"),
        evento.mesas?.name || evento.mesa_id || "N/A",
        evento.tipo,
        evento.nivel_riesgo,
        detalle.replace(/"/g, '""'), // Escapar comillas
      ];
    });

    // Crear contenido CSV
    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n");

    // Descargar archivo
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `eventos_seguridad_${new Date().toISOString().split("T")[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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

  function parsearDetalle(detalle) {
    try {
      return JSON.parse(detalle || "{}");
    } catch (e) {
      return { raw: detalle };
    }
  }

  const tiposUnicos = Array.from(new Set(eventos.map((e) => e.tipo))).sort();
  const nivelesUnicos = Array.from(new Set(eventos.map((e) => e.nivel_riesgo))).sort();

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Eventos de Seguridad</h1>
            <p className="text-gray-600 mt-1">Registro completo de eventos de riesgo</p>
          </div>
          <button
            onClick={exportarCSV}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
          >
            📥 Exportar CSV
          </button>
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Filtros</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
              <select
                value={filtros.tipo}
                onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Todos</option>
                {tiposUnicos.map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {tipo}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mesa</label>
              <select
                value={filtros.mesa_id}
                onChange={(e) => setFiltros({ ...filtros, mesa_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Todas</option>
                {mesas.map((mesa) => (
                  <option key={mesa.id} value={mesa.id}>
                    {mesa.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nivel de Riesgo
              </label>
              <select
                value={filtros.nivel_riesgo}
                onChange={(e) => setFiltros({ ...filtros, nivel_riesgo: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Todos</option>
                {nivelesUnicos.map((nivel) => (
                  <option key={nivel} value={nivel}>
                    {nivel.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha Desde
              </label>
              <input
                type="date"
                value={filtros.fechaDesde}
                onChange={(e) => setFiltros({ ...filtros, fechaDesde: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fecha Hasta</label>
              <input
                type="date"
                value={filtros.fechaHasta}
                onChange={(e) => setFiltros({ ...filtros, fechaHasta: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="mt-4">
            <button
              onClick={() =>
                setFiltros({
                  tipo: "",
                  mesa_id: "",
                  nivel_riesgo: "",
                  fechaDesde: "",
                  fechaHasta: "",
                })
              }
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
            >
              Limpiar Filtros
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded">
            {error}
          </div>
        )}

        {/* Tabla de eventos */}
        <div className="bg-white rounded-lg shadow-md overflow-hidden">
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
                    Tipo
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Nivel
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Detalle
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-4 text-center">
                      Cargando eventos...
                    </td>
                  </tr>
                ) : eventos.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-4 text-center text-gray-500">
                      No hay eventos que coincidan con los filtros
                    </td>
                  </tr>
                ) : (
                  eventos.map((evento) => {
                    const detalle = parsearDetalle(evento.detalle);
                    return (
                      <tr key={evento.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {new Date(evento.created_at).toLocaleString("es-CL")}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {evento.mesas?.name || evento.mesa_id || "N/A"}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {evento.tipo}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`px-2 py-1 rounded text-xs font-medium ${getRiesgoColor(
                              evento.nivel_riesgo
                            )}`}
                          >
                            {evento.nivel_riesgo.toUpperCase()}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          <details className="cursor-pointer">
                            <summary className="text-blue-600 hover:text-blue-800">
                              Ver detalle
                            </summary>
                            <pre className="mt-2 p-2 bg-gray-100 rounded text-xs overflow-auto max-h-40">
                              {JSON.stringify(detalle, null, 2)}
                            </pre>
                          </details>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-4 text-sm text-gray-600">
          Mostrando {eventos.length} evento(s)
        </div>
      </div>
    </div>
  );
}



