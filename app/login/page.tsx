// /app/login/page.tsx
"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createSupabaseClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [isEmailNotConfirmed, setIsEmailNotConfirmed] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const isDevelopment = process.env.NODE_ENV === "development";

  const handleResendConfirmation = async () => {
    if (!email) {
      setResendMessage("Por favor ingresa tu email primero");
      return;
    }

    setResendLoading(true);
    setResendMessage(null);

    try {
      const supabase = createSupabaseClient();
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: email,
      });

      if (resendError) {
        setResendMessage(`Error: ${resendError.message}`);
      } else {
        setResendMessage("Correo reenviado. Revisa spam y promociones.");
      }
    } catch (err: any) {
      console.error("Error reenviando confirmación:", err);
      setResendMessage("Error al reenviar. Intenta nuevamente.");
    } finally {
      setResendLoading(false);
    }
  };

  const handleChangeEmail = () => {
    setEmail("");
    setError(null);
    setWarning(null);
    setIsEmailNotConfirmed(false);
    setResendMessage(null);
  };

  const handleRetry = async () => {
    setError(null);
    setWarning(null);
    setResendMessage(null);
    setIsEmailNotConfirmed(false);
    setLoading(true);

    try {
      const supabase = createSupabaseClient();

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      // Detectar error de email no confirmado
      const errorMessage = signInError?.message?.toLowerCase() || "";
      const isEmailNotConfirmedError = signInError && (
        (errorMessage.includes("email not confirmed") ||
         errorMessage.includes("email") && (
           errorMessage.includes("confirm") || 
           errorMessage.includes("verify") ||
           errorMessage.includes("not confirmed")
         )) ||
        (signInError.status === 400 && errorMessage.includes("email"))
      );

      if (signInError) {
        setIsEmailNotConfirmed(!!isEmailNotConfirmedError);

        // En DEV: si hay error de email no confirmado pero Supabase devolvió sesión
        if (isDevelopment && isEmailNotConfirmedError && data?.user) {
          setWarning(
            "DEV: Email no confirmado. Para avanzar, desactiva confirmación en Supabase o confirma manualmente."
          );
          router.push("/admin");
          router.refresh();
          return;
        }

        setError(signInError.message);
        setLoading(false);
        return;
      }

      if (data.user) {
        router.push("/admin");
        router.refresh();
      }
    } catch (err: any) {
      console.error("Error en login:", err);
      setError("Error interno. Intenta nuevamente.");
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setWarning(null);
    setIsEmailNotConfirmed(false);
    setLoading(true);

    try {
      const supabase = createSupabaseClient();

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      // Detectar error de email no confirmado
      const errorMessage = signInError?.message?.toLowerCase() || "";
      const isEmailNotConfirmedError = signInError && (
        (errorMessage.includes("email not confirmed") ||
         errorMessage.includes("email") && (
           errorMessage.includes("confirm") || 
           errorMessage.includes("verify") ||
           errorMessage.includes("not confirmed")
         )) ||
        (signInError.status === 400 && errorMessage.includes("email"))
      );

      if (signInError) {
        setIsEmailNotConfirmed(!!isEmailNotConfirmedError);

        // En DEV: si hay error de email no confirmado pero Supabase devolvió sesión
        if (isDevelopment && isEmailNotConfirmedError && data?.user) {
          // Supabase devolvió sesión a pesar del error (configuración de Supabase permite esto en DEV)
          setWarning(
            "DEV: Email no confirmado. Para avanzar, desactiva confirmación en Supabase o confirma manualmente."
          );
          // Permitir continuar solo si hay sesión real
          router.push("/admin");
          router.refresh();
          return;
        }

        // En PROD o si no hay sesión: mostrar error normal
        setError(signInError.message);
        setLoading(false);
        return;
      }

      if (data.user) {
        // Login exitoso, redirigir
        router.push("/admin");
        router.refresh(); // Refrescar para que el servidor vea la nueva sesión
      }
    } catch (err: any) {
      console.error("Error en login:", err);
      setError("Error interno. Intenta nuevamente.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
        <h1 className="text-2xl font-semibold mb-2 text-center">
          Acceso MESA IA
        </h1>
        <p className="text-sm text-slate-400 mb-6 text-center">
          Dueños y staff de restaurantes pueden iniciar sesión para ver panel,
          cocina y analítica.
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
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-4 py-2 text-sm text-slate-50 outline-none focus:border-sky-500 transition-colors"
              placeholder="••••••••"
              disabled={loading}
            />
          </div>

          {warning && (
            <div className="p-3 rounded-lg bg-amber-900/50 border border-amber-800">
              <p className="text-sm text-amber-400">{warning}</p>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-rose-900/50 border border-rose-800">
              <p className="text-sm text-rose-400">{error}</p>
              {isEmailNotConfirmed && (
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-slate-400">
                    Revisa spam y promociones.
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleResendConfirmation}
                      disabled={resendLoading || !email}
                      className="w-full text-xs text-center text-amber-400 hover:text-amber-300 underline disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {resendLoading ? "Reenviando..." : "Reenviar confirmación"}
                    </button>
                    {resendMessage && (
                      <p className="text-xs text-sky-400 text-center">{resendMessage}</p>
                    )}
                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={handleChangeEmail}
                        className="flex-1 text-xs text-center text-slate-400 hover:text-slate-300 underline transition-colors"
                      >
                        Cambiar correo
                      </button>
                      <span className="text-slate-600">|</span>
                      <button
                        type="button"
                        onClick={handleRetry}
                        disabled={loading}
                        className="flex-1 text-xs text-center text-slate-400 hover:text-slate-300 underline disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        Volver a intentar
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium py-2.5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? "Iniciando sesión..." : "Iniciar sesión"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-slate-400">
            ¿No tienes cuenta?{" "}
            <Link
              href="/signup"
              className="text-sky-400 hover:text-sky-300 underline"
            >
              Crear cuenta
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

