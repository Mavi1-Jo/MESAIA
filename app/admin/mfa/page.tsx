'use client';

import { useEffect, useState } from 'react';

interface MFAStatus {
  mfa_enabled: boolean;
  has_secret: boolean;
}

export default function MFAPage() {
  const [status, setStatus] = useState<MFAStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [setupMode, setSetupMode] = useState(false);

  useEffect(() => {
    fetchMFAStatus();
  }, []);

  const fetchMFAStatus = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/auth/mfa/status');
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al cargar estado MFA');
      }

      setStatus(result);
      setError(null);
    } catch (err: any) {
      setError(err.message);
      console.error('Error cargando estado MFA:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSetup = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/auth/mfa/setup', {
        method: 'POST',
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al configurar MFA');
      }

      setQrCode(result.qrCode);
      setSecret(result.secret);
      setSetupMode(true);
    } catch (err: any) {
      setError(err.message);
      console.error('Error configurando MFA:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!verificationCode || verificationCode.length !== 6) {
      setError('El código debe tener 6 dígitos');
      return;
    }

    try {
      setVerifying(true);
      setError(null);
      const response = await fetch('/api/auth/mfa/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token: verificationCode,
          enable: true,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Código inválido');
      }

      // MFA habilitado correctamente
      setSetupMode(false);
      setVerificationCode('');
      setQrCode(null);
      setSecret(null);
      await fetchMFAStatus();
      alert('MFA habilitado correctamente');
    } catch (err: any) {
      setError(err.message);
      console.error('Error verificando código:', err);
    } finally {
      setVerifying(false);
    }
  };

  const handleDisable = async () => {
    if (!confirm('¿Estás seguro de que deseas deshabilitar MFA?')) {
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/auth/mfa/disable', {
        method: 'POST',
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Error al deshabilitar MFA');
      }

      await fetchMFAStatus();
      alert('MFA deshabilitado correctamente');
    } catch (err: any) {
      setError(err.message);
      console.error('Error deshabilitando MFA:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !status) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-2xl font-bold mb-6">Autenticación de Dos Factores (MFA)</h1>
          <div className="bg-slate-800 rounded-lg p-6">
            <p className="text-slate-400">Cargando...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-6">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">Autenticación de Dos Factores (MFA)</h1>

        {error && (
          <div className="bg-red-900/20 border border-red-500 rounded-lg p-4 mb-6">
            <p className="text-red-400">{error}</p>
          </div>
        )}

        {/* Estado actual */}
        <div className="bg-slate-800 rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Estado Actual</h2>
          <div className="flex items-center gap-4">
            <div
              className={`w-4 h-4 rounded-full ${
                status?.mfa_enabled ? 'bg-green-500' : 'bg-red-500'
              }`}
            />
            <p className="text-slate-300">
              MFA: {status?.mfa_enabled ? 'Habilitado' : 'Deshabilitado'}
            </p>
          </div>
        </div>

        {/* Configuración de MFA */}
        {!status?.mfa_enabled && !setupMode && (
          <div className="bg-slate-800 rounded-lg p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">Configurar MFA</h2>
            <p className="text-slate-400 mb-4">
              La autenticación de dos factores añade una capa adicional de seguridad a tu cuenta.
              Escanea el código QR con Google Authenticator o una app similar.
            </p>
            <button
              onClick={handleSetup}
              disabled={loading}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded text-white disabled:opacity-50"
            >
              {loading ? 'Configurando...' : 'Configurar MFA'}
            </button>
          </div>
        )}

        {/* QR Code y verificación */}
        {setupMode && qrCode && (
          <div className="bg-slate-800 rounded-lg p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">Paso 1: Escanear QR</h2>
            <p className="text-slate-400 mb-4">
              Escanea este código QR con Google Authenticator o una app similar:
            </p>
            <div className="flex justify-center mb-6">
              <img src={qrCode} alt="QR Code MFA" className="bg-white p-4 rounded" />
            </div>

            {secret && (
              <div className="bg-slate-700 rounded p-4 mb-4">
                <p className="text-xs text-slate-400 mb-2">O ingresa este código manualmente:</p>
                <p className="font-mono text-sm text-slate-200 break-all">{secret}</p>
              </div>
            )}

            <h3 className="text-lg font-semibold mb-4 mt-6">Paso 2: Verificar Código</h3>
            <p className="text-slate-400 mb-4">
              Ingresa el código de 6 dígitos de tu autenticador:
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                className="flex-1 px-4 py-2 bg-slate-700 border border-slate-600 rounded text-white placeholder-slate-400"
              />
              <button
                onClick={handleVerify}
                disabled={verifying || verificationCode.length !== 6}
                className="px-6 py-2 bg-green-600 hover:bg-green-700 rounded text-white disabled:opacity-50"
              >
                {verifying ? 'Verificando...' : 'Verificar y Habilitar'}
              </button>
            </div>
          </div>
        )}

        {/* Deshabilitar MFA */}
        {status?.mfa_enabled && (
          <div className="bg-slate-800 rounded-lg p-6">
            <h2 className="text-lg font-semibold mb-4">Deshabilitar MFA</h2>
            <p className="text-slate-400 mb-4">
              Si deseas deshabilitar MFA, haz clic en el botón a continuación.
            </p>
            <button
              onClick={handleDisable}
              disabled={loading}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded text-white disabled:opacity-50"
            >
              {loading ? 'Deshabilitando...' : 'Deshabilitar MFA'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

