import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { withLogging } from "@/lib/apiLogger";
import { logAudit, getRequestMetadata } from "@/lib/audit";

/**
 * Endpoint de prueba para verificar que el middleware funciona correctamente
 * Requiere el header x-api-key válido
 */
export async function GET(req: NextRequest) {
  return withLogging<any>(req, async (context) => {
    // Si llegamos aquí, el middleware ya validó la API key
    const { ip_address } = getRequestMetadata(req.headers);
    
    // Registrar auditoría
    await logAudit(
      null,
      'admin_action',
      {
        action: 'test_endpoint_access',
        path: req.nextUrl.pathname,
      },
      'low',
      {
        ip_address,
        user_agent: req.headers.get('user-agent'),
      }
    );

    return NextResponse.json(
      { 
        message: "Ruta protegida accesible",
        timestamp: new Date().toISOString(),
        path: req.nextUrl.pathname
      },
      { status: 200 }
    );
  });
}