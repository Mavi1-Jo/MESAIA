'use client';

import { useState } from 'react';

interface MesaIAClientShellProps {
  restaurantId: string;
  tableId: string;
  restaurantName?: string;
}

type ViewState = 
  | 'loading'
  | 'menu'
  | 'chat'
  | 'cart'
  | 'checkout'
  | 'payment'
  | 'order-tracking';

export default function MesaIAClientShell({
  restaurantId,
  tableId,
  restaurantName = 'Restaurante',
}: MesaIAClientShellProps) {
  const [currentView, setCurrentView] = useState<ViewState>('menu');
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [orderStatus, setOrderStatus] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-slate-900/95 backdrop-blur-sm border-b border-slate-800">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-semibold">{restaurantName}</h1>
              <p className="text-xs text-slate-400">Mesa {tableId}</p>
            </div>
            {cartItems.length > 0 && (
              <button
                onClick={() => setCurrentView('cart')}
                className="relative px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium transition-colors"
              >
                Carrito
                <span className="absolute -top-2 -right-2 bg-yellow-400 text-slate-900 text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                  {cartItems.length}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="container mx-auto px-4 py-6">
        {/* 1. Loading State - Validación QR y carga inicial */}
        {currentView === 'loading' && (
          <div className="flex flex-col items-center justify-center min-h-[60vh]">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mb-4"></div>
            <p className="text-slate-400">Validando acceso...</p>
          </div>
        )}

        {/* 2. Menú Dinámico - Visualización del menú siempre actualizado */}
        {currentView === 'menu' && (
          <section className="space-y-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold">Menú</h2>
              <button
                onClick={() => setCurrentView('chat')}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
              >
                <span>💬</span>
                Hablar con IA
              </button>
            </div>

            {/* Categorías del menú */}
            <div className="space-y-4">
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
                <h3 className="text-lg font-semibold mb-3">Categoría Ejemplo</h3>
                <div className="space-y-3">
                  {/* Item del menú */}
                  <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg">
                    <div className="flex-1">
                      <h4 className="font-medium">Plato Ejemplo</h4>
                      <p className="text-sm text-slate-400">Descripción del plato</p>
                      <p className="text-sm font-semibold text-yellow-400 mt-1">$15.000</p>
                    </div>
                    <button className="ml-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium transition-colors">
                      Agregar
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Nota de seguridad */}
            <div className="mt-6 text-xs text-slate-500 border-t border-slate-800 pt-4">
              <p>
                Menú siempre actualizado. Los precios y disponibilidad se actualizan en tiempo real.
              </p>
            </div>
          </section>
        )}

        {/* 3. Chat con IA - Interacción por texto y audio */}
        {currentView === 'chat' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">MESA IA</h2>
              <button
                onClick={() => setCurrentView('menu')}
                className="text-sm text-slate-400 hover:text-slate-300"
              >
                ← Volver al menú
              </button>
            </div>

            {/* Área de mensajes */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 min-h-[400px] max-h-[500px] overflow-y-auto space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                  <span>🤖</span>
                </div>
                <div className="flex-1 bg-slate-800/50 rounded-lg p-3">
                  <p className="text-sm">
                    ¡Hola! Soy MESA IA, tu asistente personal. Puedo ayudarte a elegir platos,
                    responder preguntas sobre el menú, y agregar items a tu pedido. ¿En qué te ayudo?
                  </p>
                </div>
              </div>
            </div>

            {/* Input de mensaje */}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Escribe tu mensaje o pregunta..."
                className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-4 py-3 text-slate-50 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button className="px-4 py-3 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors">
                🎤
              </button>
              <button className="px-4 py-3 bg-green-600 hover:bg-green-700 rounded-lg font-medium transition-colors">
                Enviar
              </button>
            </div>
          </section>
        )}

        {/* 4. Carrito - Resumen del pedido borrador */}
        {currentView === 'cart' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">Tu Pedido</h2>
              <button
                onClick={() => setCurrentView('menu')}
                className="text-sm text-slate-400 hover:text-slate-300"
              >
                ← Seguir pidiendo
              </button>
            </div>

            {/* Items del carrito */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg">
                <div className="flex-1">
                  <h4 className="font-medium">Plato Ejemplo</h4>
                  <p className="text-sm text-slate-400">Cantidad: 1</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-semibold">$15.000</span>
                  <button className="text-red-400 hover:text-red-300">Eliminar</button>
                </div>
              </div>
            </div>

            {/* Total */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4">
              <div className="flex items-center justify-between mb-4">
                <span className="text-lg font-semibold">Total</span>
                <span className="text-xl font-bold text-yellow-400">$15.000</span>
              </div>
              <button
                onClick={() => setCurrentView('checkout')}
                className="w-full py-3 bg-green-600 hover:bg-green-700 rounded-lg font-semibold transition-colors"
              >
                Confirmar Pedido
              </button>
            </div>
          </section>
        )}

        {/* 5. Checkout - Confirmación del pedido */}
        {currentView === 'checkout' && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold mb-4">Confirmar Pedido</h2>
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-4">
              <div>
                <h3 className="font-semibold mb-2">Resumen</h3>
                <p className="text-sm text-slate-400">2 items • Total: $30.000</p>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium">Notas especiales (opcional)</label>
                <textarea
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-slate-50 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Ej: Sin cebolla, bien cocido..."
                  rows={3}
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setCurrentView('cart')}
                  className="flex-1 py-3 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition-colors"
                >
                  Volver
                </button>
                <button
                  onClick={() => setCurrentView('payment')}
                  className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 rounded-lg font-semibold transition-colors"
                >
                  Continuar a Pago
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 6. Pago - Flow.cl o pago en caja */}
        {currentView === 'payment' && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold mb-4">Método de Pago</h2>
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-4">
              <button className="w-full py-4 bg-blue-600 hover:bg-blue-700 rounded-lg font-semibold transition-colors flex items-center justify-center gap-2">
                <span>💳</span>
                Pagar con Flow
              </button>
              <button className="w-full py-4 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold transition-colors flex items-center justify-center gap-2">
                <span>💰</span>
                Pagar en Caja
              </button>
              <button
                onClick={() => setCurrentView('checkout')}
                className="w-full py-3 text-slate-400 hover:text-slate-300 text-sm"
              >
                ← Volver
              </button>
            </div>
          </section>
        )}

        {/* 7. Seguimiento de Pedido - Estado en tiempo real */}
        {currentView === 'order-tracking' && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold mb-4">Estado de tu Pedido</h2>
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-green-600 rounded-full flex items-center justify-center">
                  <span>✓</span>
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold">Pedido Confirmado</h3>
                  <p className="text-sm text-slate-400">Tu pedido está siendo preparado</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center">
                  <span>🍳</span>
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold">En Cocina</h3>
                  <p className="text-sm text-slate-400">Estamos preparando tu pedido</p>
                </div>
              </div>
              <div className="flex items-center gap-3 opacity-50">
                <div className="w-12 h-12 bg-slate-700 rounded-full flex items-center justify-center">
                  <span>✓</span>
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold">Servido</h3>
                  <p className="text-sm text-slate-400">Tu pedido estará listo pronto</p>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Navigation Bottom Bar */}
      <nav className="fixed bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur-sm border-t border-slate-800">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-around">
            <button
              onClick={() => setCurrentView('menu')}
              className={`flex flex-col items-center gap-1 px-4 py-2 rounded-lg transition-colors ${
                currentView === 'menu' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-300'
              }`}
            >
              <span className="text-xl">📋</span>
              <span className="text-xs">Menú</span>
            </button>
            <button
              onClick={() => setCurrentView('chat')}
              className={`flex flex-col items-center gap-1 px-4 py-2 rounded-lg transition-colors ${
                currentView === 'chat' ? 'text-green-400' : 'text-slate-400 hover:text-slate-300'
              }`}
            >
              <span className="text-xl">💬</span>
              <span className="text-xs">IA</span>
            </button>
            {cartItems.length > 0 && (
              <button
                onClick={() => setCurrentView('cart')}
                className={`flex flex-col items-center gap-1 px-4 py-2 rounded-lg transition-colors ${
                  currentView === 'cart' ? 'text-yellow-400' : 'text-slate-400 hover:text-slate-300'
                }`}
              >
                <span className="text-xl">🛒</span>
                <span className="text-xs">Carrito</span>
              </button>
            )}
            {orderStatus && (
              <button
                onClick={() => setCurrentView('order-tracking')}
                className={`flex flex-col items-center gap-1 px-4 py-2 rounded-lg transition-colors ${
                  currentView === 'order-tracking'
                    ? 'text-blue-400'
                    : 'text-slate-400 hover:text-slate-300'
                }`}
              >
                <span className="text-xl">📍</span>
                <span className="text-xs">Pedido</span>
              </button>
            )}
          </div>
        </div>
      </nav>
    </div>
  );
}



















