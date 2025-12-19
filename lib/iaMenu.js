/**
 * Módulo de IA para generación de contenido del menú
 * 
 * Este módulo se encarga de generar descripciones, tags y textos de upsell
 * para productos del menú usando OpenAI.
 * 
 * IMPORTANTE: Este módulo solo debe usarse en el backend (API routes, server actions)
 * ya que requiere OPENAI_API_KEY que no debe exponerse al cliente.
 */

/**
 * Genera contenido de menú usando IA para un producto
 * 
 * @param {Object} producto - Objeto con información del producto
 * @param {string} producto.nombre - Nombre del producto
 * @param {string} [producto.descripcion] - Descripción básica del producto (opcional)
 * @param {string} [producto.categoria] - Categoría del producto (opcional)
 * @param {number} [producto.precio] - Precio del producto (opcional, para contexto)
 * 
 * @returns {Promise<Object>} Objeto con:
 *   - descripcion_ia: string - Descripción atractiva (60-80 palabras)
 *   - tags_ia: string - Tags separados por comas (3-8 tags)
 *   - upsell_ia: string - Texto de upsell (1-2 frases cortas)
 * 
 * @throws {Error} Si falla la llamada a OpenAI o falta la API key
 */
export async function generarTextoMenuIA(producto) {
  // Validar que tenemos la API key (solo en backend)
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENAI_API_KEY no está configurada. Esta función solo funciona en el backend."
    );
  }

  // Construir el prompt para OpenAI
  const prompt = `Eres un experto en marketing gastronómico. Genera contenido atractivo para un producto de menú de restaurante.

Producto: ${producto.nombre || "Producto sin nombre"}
${producto.descripcion ? `Descripción básica: ${producto.descripcion}` : ""}
${producto.categoria ? `Categoría: ${producto.categoria}` : ""}
${producto.precio ? `Precio: $${producto.precio.toLocaleString("es-CL")}` : ""}

Genera un JSON con exactamente estos campos (en español, tono profesional pero cercano):

1. "descripcion_ia": Una descripción atractiva de 60-80 palabras que haga que el cliente quiera pedir este producto. Usa un lenguaje apetitoso pero profesional.

2. "tags_ia": Una lista de 3 a 8 palabras clave separadas por comas, sin espacios después de las comas. Ejemplo: "popular,recomendado,vegetariano,sin gluten". Incluye características relevantes como: popular, recomendado, vegetariano, vegano, sin gluten, picante, dulce, salado, fresco, casero, tradicional, gourmet, etc.

3. "upsell_ia": 1 o 2 frases cortas (máximo 20 palabras total) orientadas a venta o sugerencia de acompañamiento. Ejemplo: "Perfecto para compartir" o "Ideal acompañado de una bebida fría".

Responde SOLO con el JSON, sin texto adicional, sin markdown, sin código. El formato debe ser válido JSON.`;

  try {
    // Llamar a la API de OpenAI
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini", // Modelo más económico y rápido
        messages: [
          {
            role: "system",
            content:
              "Eres un asistente especializado en marketing gastronómico. Siempre respondes con JSON válido, sin texto adicional.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.7, // Balance entre creatividad y consistencia
        max_tokens: 300,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        `Error en API de OpenAI: ${response.status} - ${
          errorData.error?.message || response.statusText
        }`
      );
    }

    const data = await response.json();
    const contenido = data.choices[0]?.message?.content;

    if (!contenido) {
      throw new Error("No se recibió contenido de OpenAI");
    }

    // Intentar parsear el JSON (puede venir con markdown o texto adicional)
    let jsonContent = contenido.trim();

    // Si viene envuelto en markdown, extraerlo
    if (jsonContent.startsWith("```json")) {
      jsonContent = jsonContent.replace(/```json\n?/g, "").replace(/```\n?/g, "");
    } else if (jsonContent.startsWith("```")) {
      jsonContent = jsonContent.replace(/```\n?/g, "").replace(/```\n?/g, "");
    }

    const resultado = JSON.parse(jsonContent);

    // Validar que tenga los campos requeridos
    if (!resultado.descripcion_ia || !resultado.tags_ia || !resultado.upsell_ia) {
      throw new Error(
        "La respuesta de OpenAI no contiene todos los campos requeridos"
      );
    }

    return {
      descripcion_ia: String(resultado.descripcion_ia).trim(),
      tags_ia: String(resultado.tags_ia).trim(),
      upsell_ia: String(resultado.upsell_ia).trim(),
    };
  } catch (error) {
    // Si es un error de parsing, incluir el contenido original para debugging
    if (error instanceof SyntaxError) {
      console.error("Error parseando JSON de OpenAI:", error.message);
      console.error("Contenido recibido:", contenido);
      throw new Error(
        `Error al parsear respuesta de OpenAI: ${error.message}`
      );
    }

    // Re-lanzar otros errores
    throw error;
  }
}


