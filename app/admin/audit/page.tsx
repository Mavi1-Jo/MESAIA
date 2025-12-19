'use client';

/**
 * Dashboard de Auditoría
 * 
 * Permite visualizar los últimos eventos de auditoría registrados en Supabase
 * con filtros por usuario, acción y severidad.
 */

import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

interface AuditLog {
  id: string;
  user_id: string | null;
  restaurant_id: string | null;
  action: string;
  details: Record<string, any>;
  severity: 'low' | 'medium' | 'high' | 'critical';
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, any>;
  created_at: string;
}

export default function AuditDashboard() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    user_id: '',
    action: '',
    severity: '',
  });
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  useEffect(() => {
    loadLogs();
  }, [filters]);

  async function loadLogs() {
    try {
      setLoading(true);
      setError(null);

      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !supabaseAnonKey) {
        throw new Error('Variables de entorno de Supabase no configuradas');
      }

      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      // Construir query con filtros
      let query = supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (filters.user_id) {
        query = query.eq('user_id', filters.user_id);
      }

      if (filters.action) {
        query = query.ilike('action', `%${filters.action}%`);
      }

      if (filters.severity) {
        query = query.eq('severity', filters.severity);
      }

      const { data, error: queryError } = await query;

      if (queryError) {
        throw queryError;
      }

      setLogs(data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando logs');
      console.error('Error cargando logs:', err);
    } finally {
      setLoading(false);
    }
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-600 text-white';
      case 'high':
        return 'bg-orange-500 text-white';
      case 'medium':
        return 'bg-yellow-500 text-black';
      case 'low':
        return 'bg-green-500 text-white';
      default:
        return 'bg-gray-500 text-white';
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('es-CL', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  // Obtener acciones únicas para el filtro
  const uniqueActions = Array.from(new Set(logs.map(log => log.action))).sort();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Dashboard de Auditoría</h1>

        {/* Filtros */}
        <div className="bg-slate-800 rounded-lg p-6 mb-6">
          <h2 className="text-xl font-semibold mb-4">Filtros</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Usuario ID</label>
              <input
                type="text"
                value={filters.user_id}
                onChange={(e) => setFilters({ ...filters, user_id: e.target.value })}
                placeholder="Filtrar por user_id..."
                className="w-full px-4 py-2 bg-slate-700 text-slate-50 rounded border border-slate-600 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Acción</label>
              <select
                value={filters.action}
                onChange={(e) => setFilters({ ...filters, action: e.target.value })}
                className="w-full px-4 py-2 bg-slate-700 text-slate-50 rounded border border-slate-600 focus:border-blue-500 focus:outline-none"
              >
                <option value="">Todas las acciones</option>
                {uniqueActions.map((action) => (
                  <option key={action} value={action}>
                    {action}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Severidad</label>
              <select
                value={filters.severity}
                onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
                className="w-full px-4 py-2 bg-slate-700 text-slate-50 rounded border border-slate-600 focus:border-blue-500 focus:outline-none"
              >
                <option value="">Todas las severidades</option>
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
                <option value="critical">Crítica</option>
              </select>
            </div>
          </div>
          <button
            onClick={() => setFilters({ user_id: '', action: '', severity: '' })}
            className="mt-4 px-4 py-2 bg-slate-600 hover:bg-slate-500 rounded text-sm"
          >
            Limpiar filtros
          </button>
        </div>

        {/* Estado de carga y error */}
        {loading && (
          <div className="text-center py-8">
            <p className="text-slate-400">Cargando logs...</p>
          </div>
        )}

        {error && (
          <div className="bg-red-900 border border-red-700 rounded p-4 mb-6">
            <p className="text-red-200">Error: {error}</p>
          </div>
        )}

        {/* Tabla de logs */}
        {!loading && !error && (
          <div className="bg-slate-800 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-700">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Fecha</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Acción</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Severidad</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Usuario</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">IP</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                        No se encontraron logs con los filtros aplicados
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr
                        key={log.id}
                        className="border-t border-slate-700 hover:bg-slate-750"
                      >
                        <td className="px-4 py-3 text-sm">
                          {formatDate(log.created_at)}
                        </td>
                        <td className="px-4 py-3 text-sm font-mono">
                          {log.action}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-1 rounded text-xs font-semibold ${getSeverityColor(
                              log.severity
                            )}`}
                          >
                            {log.severity}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {log.user_id ? (
                            <span className="font-mono text-xs">{log.user_id.substring(0, 8)}...</span>
                          ) : (
                            <span className="text-slate-500">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm font-mono text-xs">
                          {log.ip_address || '-'}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setSelectedLog(log)}
                            className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-sm"
                          >
                            Ver detalle
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 bg-slate-700 text-sm text-slate-300">
              Mostrando {logs.length} de los últimos 200 eventos
            </div>
          </div>
        )}

        {/* Modal de detalle */}
        {selectedLog && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-slate-800 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-2xl font-bold">Detalle del Evento</h2>
                  <button
                    onClick={() => setSelectedLog(null)}
                    className="px-4 py-2 bg-slate-600 hover:bg-slate-500 rounded"
                  >
                    Cerrar
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-semibold text-slate-400">ID</label>
                    <p className="font-mono text-sm">{selectedLog.id}</p>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-slate-400">Fecha</label>
                    <p>{formatDate(selectedLog.created_at)}</p>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-slate-400">Acción</label>
                    <p className="font-mono">{selectedLog.action}</p>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-slate-400">Severidad</label>
                    <span
                      className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getSeverityColor(
                        selectedLog.severity
                      )}`}
                    >
                      {selectedLog.severity}
                    </span>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-slate-400">Usuario ID</label>
                    <p className="font-mono text-sm">
                      {selectedLog.user_id || <span className="text-slate-500">-</span>}
                    </p>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-slate-400">Restaurante ID</label>
                    <p className="font-mono text-sm">
                      {selectedLog.restaurant_id || <span className="text-slate-500">-</span>}
                    </p>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-slate-400">IP Address</label>
                    <p className="font-mono text-sm">{selectedLog.ip_address || '-'}</p>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-slate-400">User Agent</label>
                    <p className="text-sm break-all">{selectedLog.user_agent || '-'}</p>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-slate-400">Detalles</label>
                    <pre className="bg-slate-900 p-4 rounded text-xs overflow-x-auto">
                      {JSON.stringify(selectedLog.details, null, 2)}
                    </pre>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-slate-400">Metadata</label>
                    <pre className="bg-slate-900 p-4 rounded text-xs overflow-x-auto">
                      {JSON.stringify(selectedLog.metadata, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

