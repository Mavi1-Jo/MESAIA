"use client";

import { useEffect, useState } from "react";

export default function AdminAssignments() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLogs();
  }, []);

  async function fetchLogs() {
    setLoading(true);
    const res = await fetch("/api/admin/assignments/logs");
    const json = await res.json();
    setLogs(json.data || []);
    setLoading(false);
  }

  async function reassign(logId: string, newWaiterId: string) {
    const res = await fetch("/api/admin/assignments/reassign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ log_id: logId, new_waiter_id: newWaiterId })
    });
    const j = await res.json();
    if (j.ok) fetchLogs();
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">Historial de Asignaciones</h1>
      {loading ? <p>Cargando...</p> : (
        <div className="mt-4">
          {logs.map(l => (
            <div key={l.id} className="bg-white p-3 mb-3 rounded shadow">
              <div><strong>Mesa:</strong> {l.table_number} <strong>Grupo:</strong> {l.group_size}</div>
              <div><strong>Sugerido:</strong> {l.suggested_waiter}</div>
              <div><strong>Score:</strong> {l.score}</div>
              <div className="mt-2">
                <button onClick={() => reassign(l.id, prompt("Nuevo waiter id") || "")} className="bg-yellow-500 px-2 py-1 rounded">Reasignar</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}