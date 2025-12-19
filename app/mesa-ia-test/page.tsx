'use client';

import { useState, useRef, useEffect } from 'react';
import { useMesaIA } from '@/hooks/useMesaIA';

export default function MesaIATestPage() {
  const [restaurantId, setRestaurantId] = useState('');
  const [tableId, setTableId] = useState('');
  const [inputMessage, setInputMessage] = useState('');
  
  // Estados para audio
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [lastResponseText, setLastResponseText] = useState<string | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const {
    messages,
    isLoading,
    error,
    conversationId,
    sendMessage,
    clearMessages,
  } = useMesaIA({
    restaurantId: restaurantId || 'demo-restaurant-id', // Fallback para pruebas
    tableId: tableId || undefined,
  });

  // Actualizar último texto de respuesta cuando llegue un mensaje del asistente
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage && lastMessage.role === 'assistant') {
      setLastResponseText(lastMessage.content);
    }
  }, [messages]);

  // Limpiar audio URL cuando se desmonte el componente
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || isLoading) {
      return;
    }

    await sendMessage(inputMessage);
    setInputMessage('');
  };

  // Función para iniciar grabación
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus',
      });

      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await transcribeAudio(audioBlob);
        
        // Detener el stream
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error al iniciar grabación:', error);
      alert('No se pudo acceder al micrófono. Asegúrate de dar permisos.');
    }
  };

  // Función para detener grabación
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  // Función para transcribir audio
  const transcribeAudio = async (audioBlob: Blob) => {
    if (!restaurantId) {
      alert('Por favor ingresa el Restaurant ID primero');
      return;
    }

    setIsTranscribing(true);
    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.webm');
      formData.append('restaurant_id', restaurantId);
      if (tableId) {
        formData.append('table_id', tableId);
      }
      if (conversationId) {
        formData.append('conversation_id', conversationId);
      }

      const response = await fetch('/api/audio/transcribe', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al transcribir audio');
      }

      const data = await response.json();
      
      // Mostrar el texto transcrito en el input
      setInputMessage(data.text);
      
      // Opcional: enviar automáticamente el mensaje transcrito
      // await sendMessage(data.text);
    } catch (error: any) {
      console.error('Error al transcribir:', error);
      alert(`Error al transcribir audio: ${error.message}`);
    } finally {
      setIsTranscribing(false);
    }
  };

  // Función para reproducir respuesta en voz
  const playResponseAudio = async () => {
    if (!lastResponseText || !restaurantId) {
      alert('No hay respuesta para reproducir o falta Restaurant ID');
      return;
    }

    setIsPlayingAudio(true);
    try {
      const response = await fetch('/api/audio/speak', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: lastResponseText,
          restaurant_id: restaurantId,
          table_id: tableId || null,
          conversation_id: conversationId || null,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al generar audio');
      }

      const data = await response.json();
      
      // Convertir Base64 a Blob y crear URL
      const audioBytes = Uint8Array.from(atob(data.audio_base64), c => c.charCodeAt(0));
      const audioBlob = new Blob([audioBytes], { type: 'audio/mpeg' });
      const url = URL.createObjectURL(audioBlob);
      
      // Limpiar URL anterior si existe
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      
      setAudioUrl(url);
      
      // Reproducir audio
      if (audioRef.current) {
        audioRef.current.src = url;
        audioRef.current.play();
        
        audioRef.current.onended = () => {
          setIsPlayingAudio(false);
        };
        
        audioRef.current.onerror = () => {
          setIsPlayingAudio(false);
          alert('Error al reproducir el audio');
        };
      }
    } catch (error: any) {
      console.error('Error al reproducir audio:', error);
      alert(`Error al generar audio: ${error.message}`);
      setIsPlayingAudio(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-4">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold mb-4">Mesa IA - Página de Prueba</h1>

        {/* Configuración */}
        <div className="bg-slate-900 rounded-lg p-4 mb-4 space-y-2">
          <div>
            <label className="block text-sm font-medium mb-1">
              Restaurant ID (UUID):
            </label>
            <input
              type="text"
              value={restaurantId}
              onChange={(e) => setRestaurantId(e.target.value)}
              placeholder="Ingresa el ID del restaurante"
              className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Table ID (UUID, opcional):
            </label>
            <input
              type="text"
              value={tableId}
              onChange={(e) => setTableId(e.target.value)}
              placeholder="Ingresa el ID de la mesa (opcional)"
              className="w-full bg-slate-800 border border-slate-700 rounded px-3 py-2 text-sm"
            />
          </div>
          {conversationId && (
            <div className="text-xs text-slate-400">
              Conversation ID: {conversationId}
            </div>
          )}
        </div>

        {/* Lista de mensajes */}
        <div className="bg-slate-900 rounded-lg p-4 mb-4 min-h-[400px] max-h-[600px] overflow-y-auto">
          {messages.length === 0 ? (
            <div className="text-center text-slate-500 py-8">
              No hay mensajes aún. Escribe un mensaje para comenzar.
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${
                    message.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[80%] rounded-lg px-4 py-2 ${
                      message.role === 'user'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-800 text-slate-100'
                    }`}
                  >
                    <div className="text-xs opacity-70 mb-1">
                      {message.role === 'user' ? 'Tú' : 'Mesa IA'}
                    </div>
                    <div className="whitespace-pre-wrap">{message.content}</div>
                    <div className="text-xs opacity-50 mt-1">
                      {message.timestamp.toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-slate-800 rounded-lg px-4 py-2">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-900/50 border border-red-700 rounded-lg p-3 mb-4 text-red-200">
            Error: {error}
          </div>
        )}

        {/* Formulario de envío */}
        <form onSubmit={handleSubmit} className="flex gap-2 mb-2">
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder="Escribe tu mensaje..."
            className="flex-1 bg-slate-800 border border-slate-700 rounded px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={isLoading || isTranscribing || !restaurantId}
          />
          <button
            type="submit"
            disabled={isLoading || !inputMessage.trim() || !restaurantId || isTranscribing}
            className="bg-blue-600 hover:bg-blue-700 disabled:bg-slate-700 disabled:cursor-not-allowed px-6 py-2 rounded font-medium transition-colors"
          >
            {isLoading ? 'Enviando...' : 'Enviar'}
          </button>
          <button
            type="button"
            onClick={clearMessages}
            disabled={isLoading || isTranscribing}
            className="bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:cursor-not-allowed px-4 py-2 rounded font-medium transition-colors"
          >
            Limpiar
          </button>
        </form>

        {/* Botones de audio */}
        <div className="flex gap-2 mb-4">
          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isLoading || isTranscribing || !restaurantId}
            className={`flex items-center gap-2 px-4 py-2 rounded font-medium transition-colors ${
              isRecording
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-green-600 hover:bg-green-700 text-white disabled:bg-slate-700 disabled:cursor-not-allowed'
            }`}
          >
            {isRecording ? (
              <>
                <span className="w-3 h-3 bg-white rounded-full animate-pulse"></span>
                Detener grabación
              </>
            ) : (
              <>
                🎤 Grabar
              </>
            )}
          </button>
          
          {isTranscribing && (
            <div className="flex items-center gap-2 px-4 py-2 bg-yellow-600/20 text-yellow-400 rounded">
              <div className="w-4 h-4 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin"></div>
              Transcribiendo...
            </div>
          )}

          <button
            type="button"
            onClick={playResponseAudio}
            disabled={isLoading || isPlayingAudio || !lastResponseText || !restaurantId}
            className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:bg-slate-700 disabled:cursor-not-allowed px-4 py-2 rounded font-medium transition-colors text-white"
          >
            🔊 {isPlayingAudio ? 'Reproduciendo...' : 'Reproducir respuesta'}
          </button>
        </div>

        {/* Audio element (oculto) */}
        <audio ref={audioRef} controls className="hidden" />

        {/* Instrucciones */}
        <div className="mt-4 text-xs text-slate-400 space-y-1">
          <p>💡 Instrucciones:</p>
          <p>1. Ingresa el Restaurant ID (UUID) del restaurante</p>
          <p>2. Opcionalmente ingresa el Table ID si estás probando como cliente</p>
          <p>3. <strong>Grabar audio:</strong> Presiona "🎤 Grabar" para grabar tu voz (máximo 30 segundos)</p>
          <p>4. <strong>Enviar texto:</strong> Escribe un mensaje y presiona "Enviar" o usa el texto transcrito del audio</p>
          <p>5. <strong>Reproducir respuesta:</strong> Presiona "🔊 Reproducir respuesta" para escuchar la última respuesta de la IA</p>
          <p>6. La respuesta se mostrará en tiempo real (streaming)</p>
          <p className="mt-2 text-yellow-400">⚠️ Nota: Necesitas dar permisos de micrófono en el navegador para grabar audio</p>
        </div>
      </div>
    </div>
  );
}

