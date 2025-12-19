"use client";

import { useState, useEffect } from "react";
import { supabaseClient } from "@/lib/supabaseClient";

export default function ConciliacionPage() {
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [restaurantId, setRestaurantId] = useState(null);
  const [conciliacion, setConciliacion] = useState(null);
  const [pagosSinMesa, setPagosSinMesa] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState(null);

  // Cargar restaurant_id del usuario (simplificado - en producción deberías obtenerlo del contexto de autenticación)
  useEffect(() => {
    async function cargarRestaurant() {
      try {
        // Por ahora, obtenemos el primer restaurante activo
        // En producción, esto debería venir del contexto de autenticación
        const { data, error } = await supabase
          .from('restaurants')
          .select('id')
          .eq('is_active', true)
          .limit(1)
          .maybeSingle();

        if (data) {
          setRestaurantId(data.id);
        }
      } catch (err) {
        console.error('Error cargando restaurante:', err);
      }
    }

    cargarRestaurant();
  }, []);

  // Cargar conciliación cuando cambia la fecha o restaurant_id
  useEffect(() => {
    if (restaurantId) {
      cargarConciliacion();
    }
  }, [fecha, restaurantId]);

  async function cargarConciliacion() {
    if (!restaurantId) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/conciliacion/generar?restaurant_id=${restaurantId}&fecha=${fecha}`
      );
      const data = await response.json();

      if (data.ok && data.conciliacion) {
        setConciliacion(data.conciliacion);
        cargarPagosSinMesa();
      } else {
        setConciliacion(null);
      }
    } catch (err) {
      console.error('Error cargando conciliación:', err);
      setError('Error al cargar la conciliación');
    } finally {
      setLoading(false);
    }
  }

  async function cargarPagosSinMesa() {
    if (!restaurantId) return;

    try {
      const fechaInicio = `${fecha}T00:00:00.000Z`;
      const fechaFin = `${fecha}T23:59:59.999Z`;

      const { data, error } = await supabase
        .from('pagos')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .is('mesa_id', null)
        .gte('fecha', fechaInicio)
        .lte('fecha', fechaFin)
        .order('fecha', { ascending: false });

      if (!error && data) {
        setPagosSinMesa(data);
      }
    } catch (err) {
      console.error('Error cargando pagos sin mesa:', err);
    }
  }

  async function generarConciliacion() {
    if (!restaurantId) {
      setError('No se ha seleccionado un restaurante');
      return;
    }

    setGenerando(true);
    setError(null);

    try {
      const response = await fetch('/api/conciliacion/generar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          restaurant_id: restaurantId,
          fecha: fecha,
        }),
      });

      const data = await response.json();

      if (data.ok) {
        setConciliacion(data.conciliacion);
        cargarPagosSinMesa();
        alert('Conciliación generada correctamente');
      } else {
        setError(data.error || 'Error al generar la conciliación');
      }
    } catch (err) {
      console.error('Error generando conciliación:', err);
      setError('Error al generar la conciliación');
    } finally {
      setGenerando(false);
    }
  }

  const formatearMoneda = (monto) => {
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP',
      minimumFractionDigits: 0,
    }).format(monto || 0);
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <h1 style={{ marginBottom: '20px' }}>Conciliación Diaria</h1>

      {/* Selector de fecha */}
      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', alignItems: 'center' }}>
        <label>
          Fecha:
          <input
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            style={{ marginLeft: '10px', padding: '5px' }}
          />
        </label>
        <button
          onClick={generarConciliacion}
          disabled={generando || !restaurantId}
          style={{
            padding: '8px 16px',
            backgroundColor: '#0070f3',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: generando ? 'not-allowed' : 'pointer',
          }}
        >
          {generando ? 'Generando...' : 'Generar Conciliación del Día'}
        </button>
      </div>

      {error && (
        <div style={{ padding: '10px', backgroundColor: '#fee', color: '#c00', marginBottom: '20px', borderRadius: '4px' }}>
          {error}
        </div>
      )}

      {loading && <p>Cargando conciliación...</p>}

      {conciliacion && (
        <div>
          {/* Tabla con totales */}
          <div style={{ marginBottom: '30px' }}>
            <h2 style={{ marginBottom: '15px' }}>Resumen del Día</h2>
            <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'white', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
              <thead>
                <tr style={{ backgroundColor: '#f5f5f5' }}>
                  <th style={{ padding: '12px', textAlign: 'left', borderBottom: '2px solid #ddd' }}>Concepto</th>
                  <th style={{ padding: '12px', textAlign: 'right', borderBottom: '2px solid #ddd' }}>Monto</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>Total Pedidos</td>
                  <td style={{ padding: '12px', textAlign: 'right', borderBottom: '1px solid #ddd', fontWeight: 'bold' }}>
                    {formatearMoneda(conciliacion.total_pedidos)}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>Total Pagos Flow</td>
                  <td style={{ padding: '12px', textAlign: 'right', borderBottom: '1px solid #ddd' }}>
                    {formatearMoneda(conciliacion.total_flow)}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>Total Pagos POS</td>
                  <td style={{ padding: '12px', textAlign: 'right', borderBottom: '1px solid #ddd' }}>
                    {formatearMoneda(conciliacion.total_pos)}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>Total Pagos</td>
                  <td style={{ padding: '12px', textAlign: 'right', borderBottom: '1px solid #ddd', fontWeight: 'bold' }}>
                    {formatearMoneda(conciliacion.total_pagos)}
                  </td>
                </tr>
                <tr style={{ backgroundColor: conciliacion.diferencia !== 0 ? '#fff3cd' : '#d4edda' }}>
                  <td style={{ padding: '12px', borderBottom: '1px solid #ddd', fontWeight: 'bold' }}>Diferencia</td>
                  <td style={{ padding: '12px', textAlign: 'right', borderBottom: '1px solid #ddd', fontWeight: 'bold', color: conciliacion.diferencia !== 0 ? '#856404' : '#155724' }}>
                    {formatearMoneda(conciliacion.diferencia)}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>Pedidos Cerrados</td>
                  <td style={{ padding: '12px', textAlign: 'right', borderBottom: '1px solid #ddd' }}>
                    {conciliacion.pedidos_cerrados || 0}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '12px' }}>Total Mesas</td>
                  <td style={{ padding: '12px', textAlign: 'right' }}>
                    {conciliacion.total_mesas || 0}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Alertas si hay diferencias */}
          {conciliacion.diferencia !== 0 && (
            <div style={{ 
              padding: '15px', 
              backgroundColor: '#fff3cd', 
              border: '1px solid #ffc107', 
              borderRadius: '4px', 
              marginBottom: '20px' 
            }}>
              <strong>⚠️ Alerta:</strong> Hay una diferencia de {formatearMoneda(Math.abs(conciliacion.diferencia))} entre ventas y pagos registrados.
            </div>
          )}

          {/* Lista de pagos sin mesa asociada */}
          {pagosSinMesa.length > 0 && (
            <div style={{ marginBottom: '20px' }}>
              <h2 style={{ marginBottom: '15px', color: '#dc3545' }}>
                ⚠️ Pagos sin Mesa Asociada ({pagosSinMesa.length})
              </h2>
              <div style={{ backgroundColor: '#f8d7da', padding: '15px', borderRadius: '4px', border: '1px solid #f5c6cb' }}>
                <p style={{ marginBottom: '10px', fontWeight: 'bold' }}>
                  Estos pagos no tienen una mesa asociada, lo que puede indicar un problema de registro:
                </p>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ padding: '8px', textAlign: 'left', borderBottom: '1px solid #ddd' }}>ID</th>
                      <th style={{ padding: '8px', textAlign: 'left', borderBottom: '1px solid #ddd' }}>Método</th>
                      <th style={{ padding: '8px', textAlign: 'right', borderBottom: '1px solid #ddd' }}>Monto</th>
                      <th style={{ padding: '8px', textAlign: 'left', borderBottom: '1px solid #ddd' }}>Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagosSinMesa.map((pago) => (
                      <tr key={pago.id}>
                        <td style={{ padding: '8px', borderBottom: '1px solid #ddd' }}>#{pago.id}</td>
                        <td style={{ padding: '8px', borderBottom: '1px solid #ddd' }}>{pago.metodo}</td>
                        <td style={{ padding: '8px', textAlign: 'right', borderBottom: '1px solid #ddd' }}>
                          {formatearMoneda(pago.monto)}
                        </td>
                        <td style={{ padding: '8px', borderBottom: '1px solid #ddd' }}>
                          {new Date(pago.fecha).toLocaleString('es-CL')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {pagosSinMesa.length === 0 && conciliacion.diferencia === 0 && (
            <div style={{ 
              padding: '15px', 
              backgroundColor: '#d4edda', 
              border: '1px solid #c3e6cb', 
              borderRadius: '4px',
              color: '#155724'
            }}>
              ✅ Conciliación correcta: No hay diferencias ni pagos sin mesa asociada.
            </div>
          )}
        </div>
      )}

      {!conciliacion && !loading && (
        <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
          <p>No hay conciliación para esta fecha.</p>
          <p>Haz clic en "Generar Conciliación del Día" para crear una.</p>
        </div>
      )}
    </div>
  );
}

