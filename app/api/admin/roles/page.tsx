// /app/admin/roles/page.tsx
"use client";

import { useEffect, useState } from "react";

export default function RolesAdminPage() {
  const [roles, setRoles] = useState<any[]>([]);
  const [perms, setPerms] = useState<any[]>([]);
  const [userId, setUserId] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/admin/roles", { headers: { "x-admin-key": process.env.NEXT_PUBLIC_ADMIN_API_KEY || "" }});
      const json = await res.json();
      if (json.ok) {
        setRoles(json.roles || []);
        setPerms(json.perms || []);
      }
    }
    load();
  }, []);

  async function assign(action: 'assign'|'remove', roleId: number) {
    if (!userId) return alert("Ingrese userId");
    const res = await fetch("/api/admin/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": process.env.NEXT_PUBLIC_ADMIN_API_KEY || "" },
      body: JSON.stringify({ action, userId, roleId })
    });
    const j = await res.json();
    if (j.ok) setMsg("Operación OK");
    else setMsg("Error: " + (j.message || "unknown"));
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Administración de Roles</h1>
      <div className="mb-4">
        <label className="block">User ID (supabase auth id)</label>
        <input className="border p-2 w-96" value={userId} onChange={(e) => setUserId(e.target.value)} />
      </div>

      <div>
        <h2 className="font-semibold mb-2">Roles disponibles</h2>
        <div className="grid grid-cols-3 gap-3">
          {roles.map((r: any) => (
            <div key={r.id} className="bg-white p-3 shadow rounded">
              <div className="font-semibold">{r.name}</div>
              <div className="text-sm text-gray-500">{r.description}</div>
              <div className="mt-2 flex gap-2">
                <button onClick={() => assign('assign', r.id)} className="bg-green-500 text-white px-2 py-1 rounded">Asignar</button>
                <button onClick={() => assign('remove', r.id)} className="bg-red-400 text-white px-2 py-1 rounded">Remover</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {msg && <div className="mt-4 text-sm">{msg}</div>}
    </div>
  );
}