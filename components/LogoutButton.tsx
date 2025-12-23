// /components/LogoutButton.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseClient } from "@/lib/supabase/client";

interface LogoutButtonProps {
  className?: string;
  children?: React.ReactNode;
}

export default function LogoutButton({ 
  className = "",
  children 
}: LogoutButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    setLoading(true);
    try {
      const supabase = createSupabaseClient();
      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error("Error al cerrar sesión:", error);
        // Aún así redirigir a login
      }

      router.push("/login");
      router.refresh();
    } catch (err) {
      console.error("Error en logout:", err);
      router.push("/login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleLogout}
      disabled={loading}
      className={className || "text-sm text-slate-400 hover:text-rose-400 border border-slate-700 hover:border-rose-400 rounded-lg px-3 py-1.5 transition-colors disabled:opacity-50"}
    >
      {loading ? "Cerrando..." : (children || "Cerrar sesión")}
    </button>
  );
}



