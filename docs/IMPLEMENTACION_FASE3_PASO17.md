# Implementación Fase 3 - Paso 17: Capa de Audio Completa

## ✅ Archivos Creados

### 1. Funciones de Audio (Capa de Lógica)
- **`ai/audio/transcribe.ts`**
  - Función `transcribeAudio()` que recibe un archivo de audio WebM/MP3
  - Envía el audio al modelo `whisper-1` de OpenAI
  - Retorna texto transcrito
  - Registra la transcripción en `conversation_messages` como mensaje "user"
  - Registra auditoría en `ia_audit_log`
  - Validaciones: formato (solo MP3/WebM), tamaño máximo (5MB ≈ 30 segundos)

- **`ai/audio/speak.ts`**
  - Función `speakText()` que recibe texto
  - Convierte texto a voz usando `tts-1` de OpenAI
  - Retorna audio en Base64 (formato MP3)
  - Registra auditoría en `ia_audit_log`
  - Validaciones: longitud máxima (4000 caracteres)
  - Soporta diferentes voces: 'alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'

### 2. API Routes
- **`app/api/audio/transcribe/route.ts`**
  - Endpoint: `POST /api/audio/transcribe`
  - Verifica autenticación (opcional para clientes, requerido para staff)
  - Verifica permisos: clientes solo pueden usar audio para su propia mesa
  - Valida formato de audio (solo MP3/WebM)
  - Valida tamaño máximo (5MB)
  - Sube audio a Supabase Storage (opcional, comentado por defecto)
  - Llama a `transcribeAudio()` de `/ai/audio/transcribe`
  - Guarda mensaje en `conversation_messages` como "user"
  - Retorna texto transcrito y conversation_id

- **`app/api/audio/speak/route.ts`**
  - Endpoint: `POST /api/audio/speak`
  - Verifica autenticación (opcional para clientes)
  - Verifica permisos: clientes solo pueden usar TTS para su propia mesa
  - Recibe texto en JSON
  - Llama a `speakText()` de `/ai/audio/speak`
  - Retorna audio en Base64 (formato MP3)

### 3. Frontend
- **`app/mesa-ia-test/page.tsx`** (modificado)
  - ✅ Botón "🎤 Grabar"
    - Usa MediaRecorder API del navegador
    - Graba audio en formato WebM
    - Obtiene un blob del audio grabado
    - Lo envía a `/api/audio/transcribe`
    - Muestra el texto transcrito en el input
    - Indicador visual durante la transcripción
  
  - ✅ Botón "Enviar" (ya existía, mejorado)
    - Envía texto a `/api/ia/chat` (creado en paso 16)
    - Funciona con texto escrito o transcrito
  
  - ✅ Botón "🔊 Reproducir respuesta"
    - Llama a `/api/audio/speak` con el último texto de respuesta
    - Reproduce el audio en un elemento `<audio>` del navegador
    - Indicador visual durante la reproducción

## 🔒 Seguridad Implementada

1. **Validación de formato**: Solo acepta MP3 y WebM
2. **Límite de tamaño**: Máximo 5MB (aproximadamente 30 segundos)
3. **Validación de permisos**: 
   - Clientes solo pueden usar audio para su propia mesa
   - Se verifica que `table_id` pertenezca al `restaurant_id` correcto
4. **Autenticación**: Opcional para clientes, requerida para staff/admin
5. **Validación de longitud de texto**: Máximo 4000 caracteres para TTS

## 📝 Integración con Memoria

- Toda transcripción se almacena en `conversation_messages` igual que un mensaje escrito
- Se guarda con metadata indicando que fue de origen "audio"
- Se registra en `ia_audit_log` con información completa:
  - Modelo usado (whisper-1 para transcripción, tts-1 para voz)
  - Tiempo de respuesta
  - Tamaño del archivo
  - Formato de audio

## 🗄️ Estructura de Datos

### Tablas Utilizadas (ya existentes del Paso 16)

1. **`conversations`**
   - Almacena conversaciones por restaurante/mesa/usuario
   - Se crea automáticamente si no existe

2. **`conversation_messages`**
   - Almacena cada mensaje (texto o transcripción)
   - Campo `metadata` incluye información del audio si aplica

3. **`ia_audit_log`**
   - Registra todas las operaciones de IA
   - Incluye transcripciones y generaciones de voz
   - Metadata con detalles técnicos

## 🚀 Configuración Requerida

### Variables de Entorno

Asegúrate de tener en tu `.env.local`:

```env
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini  # Opcional, por defecto usa gpt-4o-mini
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...  # Para operaciones administrativas
```

### Dependencias

Las siguientes dependencias ya deberían estar instaladas:
- `openai` - Cliente oficial de OpenAI
- `@supabase/supabase-js` - Cliente de Supabase
- `@supabase/auth-helpers-nextjs` - Helpers de autenticación

## 🧪 Cómo Probar

### 1. Iniciar el servidor de desarrollo

```bash
npm run dev
```

### 2. Acceder a la página de prueba

```
http://localhost:3000/mesa-ia-test
```

### 3. Configurar parámetros

- Ingresa el `restaurant_id` (UUID del restaurante)
- Opcionalmente ingresa el `table_id` (UUID de la mesa)

### 4. Probar grabación de audio

1. **Dar permisos de micrófono**:
   - El navegador pedirá permisos al hacer clic en "🎤 Grabar"
   - Acepta los permisos

2. **Grabar audio**:
   - Haz clic en "🎤 Grabar"
   - Habla durante máximo 30 segundos
   - Haz clic en "Detener grabación"
   - El texto transcrito aparecerá automáticamente en el input

3. **Enviar mensaje**:
   - El texto transcrito ya está en el input
   - Haz clic en "Enviar" o modifica el texto antes de enviar
   - La respuesta de la IA aparecerá en tiempo real (streaming)

4. **Reproducir respuesta en voz**:
   - Espera a que llegue una respuesta del asistente
   - Haz clic en "🔊 Reproducir respuesta"
   - El audio se reproducirá automáticamente

### 5. Verificar en la base de datos

Puedes verificar que todo se guardó correctamente:

```sql
-- Ver mensajes de conversación (incluyendo transcripciones)
SELECT * FROM conversation_messages 
WHERE conversation_id = 'TU_CONVERSATION_ID'
ORDER BY created_at;

-- Ver auditoría de operaciones de audio
SELECT * FROM ia_audit_log 
WHERE restaurant_id = 'TU_RESTAURANT_ID'
AND metadata->>'operation' IN ('transcribe', 'text_to_speech')
ORDER BY created_at DESC;
```

## 📋 Listado Completo de Archivos

### Archivos Creados
1. `ai/audio/transcribe.ts`
2. `ai/audio/speak.ts`
3. `app/api/audio/transcribe/route.ts`
4. `app/api/audio/speak/route.ts`

### Archivos Modificados
1. `app/mesa-ia-test/page.tsx`

### Archivos Eliminados (limpieza)
1. `ai/audio/transcribe/route.ts` (ubicación incorrecta)
2. `ai/audio/speak/route.ts` (ubicación incorrecta)

## 🔧 SQL Adicional (si es necesario)

Las tablas `conversations`, `conversation_messages` e `ia_audit_log` ya deberían existir del Paso 16. Si no existen, ejecuta el SQL del documento `docs/IMPLEMENTACION_FASE3_PASO16.md`.

### Opcional: Habilitar almacenamiento de audio en Supabase Storage

Si quieres guardar los archivos de audio en Supabase Storage:

1. **Crear bucket en Supabase**:
   - Ve a Storage en tu proyecto de Supabase
   - Crea un bucket llamado `audio-files`
   - Configura políticas de acceso según necesites

2. **Descomentar código en `/app/api/audio/transcribe/route.ts`**:
   - Busca la sección comentada que dice "Si quieres guardar el audio, descomenta esto:"
   - Descomenta el código de subida a Storage

## ⚠️ Notas Importantes

1. **Permisos del navegador**: 
   - El usuario debe dar permisos de micrófono para grabar audio
   - Algunos navegadores pueden requerir HTTPS para acceder al micrófono

2. **Formatos de audio**:
   - El navegador graba en WebM por defecto (compatible con MediaRecorder)
   - Whisper acepta múltiples formatos, pero recomendamos WebM o MP3

3. **Límites de OpenAI**:
   - Whisper: máximo 25MB por archivo (nosotros limitamos a 5MB)
   - TTS: máximo 4000 caracteres por request

4. **Costos**:
   - Whisper: $0.006 por minuto
   - TTS: $15.00 por 1M caracteres
   - Considera implementar rate limiting para producción

5. **Latencia**:
   - La transcripción puede tardar 2-5 segundos dependiendo de la duración
   - La generación de voz puede tardar 1-3 segundos dependiendo de la longitud del texto

## 🎯 Próximos Pasos Sugeridos

1. **Mejoras de UX**:
   - Indicador visual de nivel de audio durante la grabación
   - Previsualización del audio antes de enviar
   - Opción de cancelar grabación

2. **Optimizaciones**:
   - Compresión de audio antes de enviar
   - Cache de respuestas de TTS para textos repetidos
   - Streaming de audio en tiempo real

3. **Funcionalidades adicionales**:
   - Soporte para múltiples idiomas
   - Detección automática de idioma
   - Selección de voz por usuario
   - Historial de audios grabados

## ✅ Checklist de Implementación

- [x] Crear `/ai/audio/transcribe.ts`
- [x] Crear `/ai/audio/speak.ts`
- [x] Crear `/app/api/audio/transcribe/route.ts`
- [x] Crear `/app/api/audio/speak/route.ts`
- [x] Modificar `/app/mesa-ia-test/page.tsx` con botones de audio
- [x] Implementar validaciones de seguridad
- [x] Integrar con sistema de memoria (conversation_messages)
- [x] Integrar con sistema de auditoría (ia_audit_log)
- [x] Documentación completa

## 🐛 Solución de Problemas

### Error: "No se pudo acceder al micrófono"
- Verifica que el navegador tenga permisos de micrófono
- En Chrome/Edge: Configuración → Privacidad → Micrófono
- En Firefox: Configuración → Privacidad → Permisos → Micrófono

### Error: "Formato de audio no soportado"
- Asegúrate de usar un navegador moderno (Chrome, Firefox, Edge, Safari)
- El formato WebM es el estándar para MediaRecorder

### Error: "El archivo de audio es demasiado grande"
- Reduce la duración de la grabación (máximo 30 segundos)
- Verifica que no haya problemas de compresión

### Error: "OPENAI_API_KEY no está definida"
- Verifica que la variable de entorno esté en `.env.local`
- Reinicia el servidor de desarrollo después de agregar variables

### La transcripción no aparece
- Verifica la consola del navegador para errores
- Verifica que el audio se haya grabado correctamente
- Verifica que la API de OpenAI esté funcionando

