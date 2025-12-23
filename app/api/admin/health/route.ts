import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { validateAdminEnvVars } from "@/lib/adminAuth";
import { withLogging } from "@/lib/apiLogger";
import { logAudit, getRequestMetadata } from "@/lib/audit";

/**
 * Endpoint de diagnóstico para verificar la configuración del sistema
 * Requiere el header x-api-key válido
 * 
 * Útil para verificar que todas las variables de entorno estén configuradas correctamente
 */
export async function GET(req: NextRequest) {
  return withLogging<any>(req, async (context) => {
    // Si llegamos aquí, el middleware ya validó la API key
    const envStatus = validateAdminEnvVars();
    
    // Determinar si hay problemas críticos
    const hasCriticalIssues = !envStatus.ADMIN_API_KEY.configured || 
                               !envStatus.NEXT_PUBLIC_SUPABASE_URL.configured || 
                               !envStatus.NEXT_PUBLIC_SUPABASE_ANON_KEY.configured;

    const { ip_address } = getRequestMetadata(req.headers);

    // Registrar auditoría
    await logAudit(
      null,
      'admin_action',
      {
        action: 'health_check',
        has_critical_issues: hasCriticalIssues,
      },
      hasCriticalIssues ? 'high' : 'low',
      {
        ip_address,
        user_agent: req.headers.get('user-agent'),
      }
    );

    return NextResponse.json(
      {
        status: hasCriticalIssues ? "warning" : "ok",
        message: hasCriticalIssues 
          ? "Algunas variables de entorno críticas no están configuradas"
          : "Todas las variables de entorno críticas están configuradas",
        timestamp: new Date().toISOString(),
        environment: {
          nodeEnv: process.env.NODE_ENV || "development",
          variables: envStatus
        },
        middleware: {
          active: true,
          message: "El middleware está protegiendo las rutas /api/admin/*"
        }
      },
      { 
        status: 200, // 200 porque la API key es válida, solo informamos el estado
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          "Pragma": "no-cache",
          "Expires": "0"
        }
      }
    );
  });
}

