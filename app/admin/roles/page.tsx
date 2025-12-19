'use client';

import { useEffect, useState } from 'react';

interface Role {
  code: string;
  name: string;
  description: string;
}

interface Permission {
  code: string;
  name?: string;
  description?: string;
}

interface RolesData {
  user: {
    id: string;
    email?: string;
  };
  roles: Role[];
  permissions: Permission[];
}

export default function RolesPage() {
  const [data, setData] = useState<RolesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchRoles();
  }, []);

  const fetchRoles = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/auth/roles');
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al cargar roles');
      }

      setData(result);
      setError(null);
    } catch (err: any) {
      setError(err.message);
      console.error('Error cargando roles:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl font-bold mb-6">Mis Roles y Permisos</h1>
          <div className="bg-slate-800 rounded-lg p-6">
            <p className="text-slate-400">Cargando...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl font-bold mb-6">Mis Roles y Permisos</h1>
          <div className="bg-red-900/20 border border-red-500 rounded-lg p-6">
            <p className="text-red-400">Error: {error}</p>
            <button
              onClick={fetchRoles}
              className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded text-white"
            >
              Reintentar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">Mis Roles y Permisos</h1>

        {data && (
          <>
            {/* Información del usuario */}
            <div className="bg-slate-800 rounded-lg p-6 mb-6">
              <h2 className="text-lg font-semibold mb-2">Usuario</h2>
              <p className="text-slate-300">
                <span className="font-medium">Email:</span> {data.user.email || 'N/A'}
              </p>
              <p className="text-slate-300">
                <span className="font-medium">ID:</span> {data.user.id}
              </p>
            </div>

            {/* Roles */}
            <div className="bg-slate-800 rounded-lg p-6 mb-6">
              <h2 className="text-lg font-semibold mb-4">Roles Asignados</h2>
              {data.roles.length === 0 ? (
                <p className="text-slate-400">No tienes roles asignados</p>
              ) : (
                <div className="space-y-3">
                  {data.roles.map((role) => (
                    <div
                      key={role.code}
                      className="bg-slate-700 rounded p-4 border border-slate-600"
                    >
                      <h3 className="font-semibold text-blue-400">{role.name}</h3>
                      <p className="text-sm text-slate-400 mt-1">{role.description}</p>
                      <p className="text-xs text-slate-500 mt-2">Código: {role.code}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Permisos */}
            <div className="bg-slate-800 rounded-lg p-6">
              <h2 className="text-lg font-semibold mb-4">Permisos Disponibles</h2>
              {data.permissions.length === 0 ? (
                <p className="text-slate-400">No tienes permisos asignados</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {data.permissions.map((permission) => (
                    <div
                      key={permission.code}
                      className="bg-slate-700 rounded p-4 border border-slate-600"
                    >
                      <h3 className="font-semibold text-green-400">
                        {permission.name || permission.code}
                      </h3>
                      {permission.description && (
                        <p className="text-sm text-slate-400 mt-1">
                          {permission.description}
                        </p>
                      )}
                      <p className="text-xs text-slate-500 mt-2">
                        Código: {permission.code}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

