// /app/signup/page.tsx
"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createSupabaseClient } from "@/lib/supabase/client";

export default function SignUpPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const supabase = createSupabaseClient();

      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (signUpError) {
        setError(signUpError.message);
        setLoading(false);
        return;
      }

      if (data.user) {
        // Verificar si requiere confirmación de email
        if (data.user.email_confirmed_at) {
          // Email ya confirmado, redirigir
          setMessage("Cuenta creada exitosamente. Redirigiendo...");
          setTimeout(() => {
            router.push("/admin");
            router.refresh();
          }, 1500);
        } else {
          // Requiere confirmación de email
          setMessage(
            "Cuenta creada. Por favor, revisa tu correo para confirmar tu cuenta antes de iniciar sesión."
          );
          setLoading(false);
        }
      }
    } catch (err: any) {
      console.error("Error en signup:", err);
      setError("Error interno. Intenta nuevamente.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
        <h1 className="text-2xl font-semibold mb-2 text-center">
          Crear Cuenta
        </h1>
        <p className="text-sm text-slate-400 mb-6 text-center">
          Crea una cuenta para acceder al panel de MESA IA
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="email" className="block text-sm text-slate-300">
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-4 py-2 text-sm text-slate-50 outline-none focus:border-sky-500 transition-colors"
              placeholder="tu@email.com"
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="block text-sm text-slate-300">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-4 py-2 text-sm text-slate-50 outline-none focus:border-sky-500 transition-colors"
              placeholder="Mínimo 6 caracteres"
              disabled={loading}
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-900/50 border border-rose-800">
              <p className="text-sm text-rose-400">{error}</p>
            </div>
          )}

          {message && (
            <div className="p-3 rounded-lg bg-sky-900/50 border border-sky-800">
              <p className="text-sm text-sky-400">{message}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium py-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? "Creando cuenta..." : "Crear cuenta"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-slate-400">
            ¿Ya tienes cuenta?{" "}
            <Link
              href="/login"
              className="text-sky-400 hover:text-sky-300 underline"
            >
              Iniciar sesión
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}



