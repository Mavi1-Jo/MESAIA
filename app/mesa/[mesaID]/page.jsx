"use client";

import { useState, useEffect } from "react";
import { supabaseClient } from "@/lib/supabaseClient";
import { isOutOfStock, isLowStock } from "@/lib/stock";

export default function MesaPage({ params }) {
  const { mesaID } = params;

  const [mesa, setMesa] = useState(null);
  const [restaurante, setRestaurante] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pedido, setPedido] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [pedidoIdConfirmado, setPedidoIdConfirmado] = useState(null);
  const [procesandoPago, setProcesandoPago] = useState(false);
  const [pedidoConfirmado, setPedidoConfirmado] = useState(null);
  const [mostrarModalPagoParcial, setMostrarModalPagoParcial] = useState(false);
  const [tipoMonto, setTipoMonto] = useState('exacto'); // 'exacto' | 'porcentaje'
  const [montoInput, setMontoInput] = useState('');
  const [porcentajeInput, setPorcentajeInput] = useState('');
  const [propinaInput, setPropinaInput] = useState('');
  const [tipoPropina, setTipoPropina] = useState('sugerida'); // 'sugerida' | 'personalizada'
  const [personaInput, setPersonaInput] = useState('');
  const [mostrarModalReserva, setMostrarModalReserva] = useState(false);
  const [nombreReserva, setNombreReserva] = useState('');
  const [horaReserva, setHoraReserva] = useState('');
  const [montoReserva, setMontoReserva] = useState('');
  const [procesandoReserva, setProcesandoReserva] = useState(false);

  // Cargar datos de la mesa y el menú
  useEffect(() => {
    async function cargarDatos() {
      try {
        setLoading(true);
        setError(null);

        // 1. Buscar la mesa por ID o por qr_token
        // Convertir mesaID a número si es posible, sino buscar por qr_token
        const mesaIdNum = parseInt(mesaID);
        const isNumeric = !isNaN(mesaIdNum);

        let mesaData, mesaError;
        if (isNumeric) {
          // Buscar por ID numérico
          const result = await supabase
            .from("mesas")
            .select("*, restaurant:restaurants(*)")
            .eq("id", mesaIdNum)
            .eq("is_active", true)
            .single();
          mesaData = result.data;
          mesaError = result.error;
        } else {
          // Buscar por qr_token
          const result = await supabase
            .from("mesas")
            .select("*, restaurant:restaurants(*)")
            .eq("qr_token", mesaID)
            .eq("is_active", true)
            .single();
          mesaData = result.data;
          mesaError = result.error;
        }

        if (mesaError || !mesaData) {
          throw new Error("Mesa no encontrada o inactiva");
        }

        setMesa(mesaData);
        setRestaurante(mesaData.restaurant);

        // 2. Cargar productos del menú del restaurante (incluyendo stock completo y campos IA)
        const { data: itemsData, error: itemsError } = await supabase
          .from("productos")
          .select("*")
          .eq("restaurant_id", mesaData.restaurant_id)
          .eq("is_available", true)
          .order("name");
        
        // Asegurar que cargamos stock, stock_minimo, alerta_stock
        // También descripcion_ia, tags_ia, upsell_ia (ya vienen en el select "*")

        if (itemsError) {
          throw itemsError;
        }

        setMenuItems(itemsData || []);
      } catch (err) {
        console.error("Error cargando datos:", err);
        setError(err.message || "Error al cargar los datos");
      } finally {
        setLoading(false);
      }
    }

    cargarDatos();
  }, [mesaID]);

  // Cargar datos del pedido confirmado cuando cambia pedidoIdConfirmado
  useEffect(() => {
    async function cargarPedidoConfirmado() {
      if (!pedidoIdConfirmado) {
        setPedidoConfirmado(null);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('pedidos')
          .select('id, total_clp, total_original, total_pagado, saldos, status')
          .eq('id', pedidoIdConfirmado)
          .single();

        if (error) {
          console.error('Error cargando pedido confirmado:', error);
          return;
        }

        setPedidoConfirmado(data);
      } catch (err) {
        console.error('Error cargando pedido confirmado:', err);
      }
    }

    cargarPedidoConfirmado();
    
    // Refrescar cada 5 segundos para ver actualizaciones de pagos
    const interval = setInterval(cargarPedidoConfirmado, 5000);
    return () => clearInterval(interval);
  }, [pedidoIdConfirmado]);

  const agregar = (item) => {
    // Validar stock antes de agregar
    if (isOutOfStock(item)) {
      alert(`${item.name} está agotado. Por favor, elige otro producto.`);
      return;
    }

    // Verificar stock disponible en el carrito actual
    const cantidadEnCarrito = pedido.filter((p) => p.id === item.id).length;
    const stockDisponible = item.stock;

    // Si stock es null, no se controla stock (siempre disponible)
    if (stockDisponible !== null && stockDisponible !== undefined && cantidadEnCarrito >= stockDisponible) {
      alert(
        `No hay más unidades disponibles de ${item.name}. Stock: ${stockDisponible}`
      );
      return;
    }

    setPedido([...pedido, item]);
  };

  const quitar = (index) => {
    const nuevoPedido = pedido.filter((_, i) => i !== index);
    setPedido(nuevoPedido);
  };

  const calcularTotal = () => {
    return pedido.reduce((sum, item) => sum + (item.price_clp || 0), 0);
  };

  const crearReserva = async () => {
    if (!nombreReserva || !horaReserva || !montoReserva) {
      alert("Por favor completa todos los campos");
      return;
    }

    if (!mesa || !mesa.id) {
      alert("Error: No se pudo identificar la mesa");
      return;
    }

    const monto = parseInt(montoReserva.replace(/[^0-9]/g, '')) || 0;
    if (monto <= 0) {
      alert("El monto debe ser mayor a 0");
      return;
    }

    // Validar formato de fecha/hora
    const fechaHora = new Date(horaReserva);
    if (isNaN(fechaHora.getTime())) {
      alert("Formato de fecha y hora inválido");
      return;
    }

    setProcesandoReserva(true);

    try {
      const res = await fetch("/api/reservas/crear", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mesa_id: mesa.id,
          nombre_cliente: nombreReserva,
          hora_llegada: fechaHora.toISOString(),
          monto_reserva: monto,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Error al crear la reserva");
      }

      // Cerrar modal y redirigir a Flow
      setMostrarModalReserva(false);
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error("No se recibió la URL de pago");
      }
    } catch (err) {
      console.error("Error creando reserva:", err);
      alert("Error al crear la reserva: " + err.message);
      setProcesandoReserva(false);
    }
  };

  const pagarConFlow = async () => {
    if (!pedidoIdConfirmado) {
      alert("No hay un pedido confirmado para pagar");
      return;
    }

    setProcesandoPago(true);

    try {
      const res = await fetch("/api/pagos/crear", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          pedido_id: pedidoIdConfirmado,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Error al crear la orden de pago");
      }

      // Redirigir al usuario a la URL de Flow
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error("No se recibió la URL de pago");
      }
    } catch (err) {
      console.error("Error iniciando pago:", err);
      alert("Error al iniciar el pago: " + err.message);
      setProcesandoPago(false);
    }
  };

  const pagarParcial = async () => {
    if (!pedidoIdConfirmado || !pedidoConfirmado) {
      alert("No hay un pedido confirmado para pagar");
      return;
    }

    setProcesandoPago(true);

    try {
      // Calcular monto según el tipo
      let monto = 0;
      if (tipoMonto === 'exacto') {
        monto = parseInt(montoInput.replace(/[^0-9]/g, '')) || 0;
      } else {
        const porcentaje = parseFloat(porcentajeInput) || 0;
        const totalOriginal = pedidoConfirmado.total_original || pedidoConfirmado.total_clp || 0;
        monto = Math.round((totalOriginal * porcentaje) / 100);
      }

      // Calcular propina
      let propina = 0;
      if (tipoPropina === 'sugerida') {
        const porcentajePropina = parseFloat(propinaInput) || 0;
        propina = Math.round((monto * porcentajePropina) / 100);
      } else {
        propina = parseInt(propinaInput.replace(/[^0-9]/g, '')) || 0;
      }

      if (monto <= 0) {
        alert("El monto debe ser mayor a 0");
        setProcesandoPago(false);
        return;
      }

      const res = await fetch("/api/pagos/parcial/crear", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          pedido_id: pedidoIdConfirmado,
          monto: monto,
          propina: propina,
          persona: personaInput || null,
          tipo_monto: tipoMonto,
          porcentaje: tipoMonto === 'porcentaje' ? parseFloat(porcentajeInput) : null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Error al crear la orden de pago parcial");
      }

      // Cerrar modal y redirigir a Flow
      setMostrarModalPagoParcial(false);
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error("No se recibió la URL de pago");
      }
    } catch (err) {
      console.error("Error iniciando pago parcial:", err);
      alert("Error al iniciar el pago parcial: " + err.message);
      setProcesandoPago(false);
    }
  };

  // Calcular valores para mostrar
  const calcularValoresPago = () => {
    if (!pedidoConfirmado) {
      return { total: 0, pagado: 0, pendiente: 0, porcentaje: 0, propinaTotal: 0 };
    }

    const totalOriginal = pedidoConfirmado.total_original || pedidoConfirmado.total_clp || 0;
    const totalPagado = pedidoConfirmado.total_pagado || 0;
    const saldos = Array.isArray(pedidoConfirmado.saldos) ? pedidoConfirmado.saldos : [];
    const propinaTotal = saldos.reduce((sum, pago) => sum + (pago.propina || 0), 0);
    const totalConPropina = totalOriginal + propinaTotal;
    const pendiente = Math.max(0, totalConPropina - totalPagado);
    const porcentaje = totalConPropina > 0 ? Math.round((totalPagado / totalConPropina) * 100) : 0;

    return { total: totalConPropina, pagado: totalPagado, pendiente, porcentaje, propinaTotal };
  };

  const enviarPedido = async () => {
    if (pedido.length === 0) {
      alert("Tu pedido está vacío");
      return;
    }

    if (!mesa || !mesa.restaurant_id) {
      alert("Error: No se pudo identificar la mesa");
      return;
    }

    setEnviando(true);

    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mesaId: mesa.id,
          restaurantId: mesa.restaurant_id,
          items: pedido.map((item) => ({
            producto_id: item.id,
            quantity: 1,
            unit_price_clp: item.price_clp,
          })),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        // Manejar error 409 (Conflict) - Stock insuficiente
        if (res.status === 409) {
          const mensaje = data.message || "Uno de los productos se quedó sin stock mientras realizabas tu pedido.";
          alert(mensaje + "\n\nPor favor, revisa el menú y vuelve a intentar.");
          // Recargar el menú para actualizar el stock visible
          const { data: itemsData } = await supabase
            .from("productos")
            .select("*")
            .eq("restaurant_id", mesa.restaurant_id)
            .eq("is_available", true)
            .order("name");
          if (itemsData) {
            setMenuItems(itemsData);
          }
          return;
        }
        throw new Error(data.error || data.message || "Error al enviar el pedido");
      }

      // Guardar el ID del pedido confirmado para poder pagarlo
      if (data.pedidoId) {
        setPedidoIdConfirmado(data.pedidoId);
        // Cargar datos del pedido inmediatamente
        const { data: pedidoData } = await supabase
          .from('pedidos')
          .select('id, total_clp, total_original, total_pagado, saldos, status')
          .eq('id', data.pedidoId)
          .single();
        if (pedidoData) {
          setPedidoConfirmado(pedidoData);
        }
      }
      
      alert("¡Pedido enviado correctamente! Ahora puedes pagarlo.");
      setPedido([]);
      
      // Recargar el menú para actualizar el stock
      const { data: itemsData } = await supabase
        .from("productos")
        .select("*")
        .eq("restaurant_id", mesa.restaurant_id)
        .eq("is_available", true)
        .order("name");
      if (itemsData) {
        setMenuItems(itemsData);
      }
    } catch (err) {
      console.error("Error enviando pedido:", err);
      alert("Error al enviar el pedido: " + err.message);
    } finally {
      setEnviando(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <p>Cargando...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <h2>Error</h2>
        <p>{error}</p>
      </div>
    );
  }

  if (!mesa) {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <p>Mesa no encontrada</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 20, maxWidth: 800, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1>Mesa {mesa.name || mesaID}</h1>
          {restaurante && <p style={{ color: "#666" }}>{restaurante.name}</p>}
        </div>
        <button
          onClick={() => setMostrarModalReserva(true)}
          style={{
            padding: "12px 24px",
            background: "#4CAF50",
            color: "white",
            border: "none",
            borderRadius: 8,
            cursor: "pointer",
            fontSize: "1em",
            fontWeight: "bold",
          }}
        >
          📅 Reservar Mesa
        </button>
      </div>

      <h2 style={{ marginTop: 30 }}>Menú</h2>
      {menuItems.length === 0 ? (
        <p>No hay productos disponibles en este momento</p>
      ) : (
        <div style={{ display: "grid", gap: 10, marginBottom: 30 }}>
          {menuItems.map((item) => {
            const agotado = isOutOfStock(item);
            const bajoStock = isLowStock(item);
            const cantidadEnCarrito = pedido.filter((p) => p.id === item.id).length;
            const stockDisponible = item.stock;
            const puedeAgregar =
              stockDisponible === null || stockDisponible === undefined || cantidadEnCarrito < stockDisponible;

            return (
              <button
                key={item.id}
                onClick={() => agregar(item)}
                disabled={agotado || !puedeAgregar}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: 15,
                  border: `2px solid ${agotado ? "#f44336" : bajoStock ? "#ff9800" : "#ddd"}`,
                  borderRadius: 8,
                  background: agotado ? "#f5f5f5" : "#fff",
                  cursor: agotado || !puedeAgregar ? "not-allowed" : "pointer",
                  textAlign: "left",
                  opacity: agotado ? 0.6 : 1,
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <strong>{item.name}</strong>
                    {agotado && (
                      <span
                        style={{
                          padding: "2px 8px",
                          background: "#f44336",
                          color: "white",
                          borderRadius: 4,
                          fontSize: "0.75em",
                          fontWeight: "bold",
                        }}
                      >
                        AGOTADO
                      </span>
                    )}
                    {bajoStock && !agotado && (
                      <span
                        style={{
                          padding: "2px 8px",
                          background: "#ff9800",
                          color: "white",
                          borderRadius: 4,
                          fontSize: "0.75em",
                          fontWeight: "bold",
                        }}
                      >
                        ¡QUEDAN POCAS!
                      </span>
                    )}
                  </div>
                  {/* Mostrar descripción IA si existe, sino la descripción normal */}
                  {(item.descripcion_ia || item.description) && (
                    <p style={{ margin: "5px 0 0 0", fontSize: "0.9em", color: "#666" }}>
                      {item.descripcion_ia || item.description}
                    </p>
                  )}
                  {/* Mostrar upsell IA si existe */}
                  {item.upsell_ia && (
                    <p style={{ margin: "5px 0 0 0", fontSize: "0.85em", color: "#4CAF50", fontStyle: "italic" }}>
                      {item.upsell_ia}
                    </p>
                  )}
                  {item.stock !== null && item.stock !== undefined && (
                    <p
                      style={{
                        margin: "5px 0 0 0",
                        fontSize: "0.85em",
                        color: agotado ? "#f44336" : bajoStock ? "#ff9800" : "#4CAF50",
                        fontWeight: "500",
                      }}
                    >
                      {agotado ? "✗ Agotado" : bajoStock ? `⚠ ¡Quedan ${item.stock}!` : `✓ ${item.stock} disponibles`}
                    </p>
                  )}
                </div>
                <div style={{ fontWeight: "bold", color: agotado ? "#999" : "#000" }}>
                  ${item.price_clp?.toLocaleString("es-CL")}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <h2 style={{ marginTop: 30 }}>Pedido actual</h2>
      {pedido.length === 0 ? (
        <p style={{ color: "#666" }}>Tu pedido está vacío</p>
      ) : (
        <div style={{ marginBottom: 20 }}>
          {pedido.map((p, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: 10,
                borderBottom: "1px solid #eee",
              }}
            >
              <span>{p.name}</span>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span>${p.price_clp?.toLocaleString("es-CL")}</span>
                <button
                  onClick={() => quitar(i)}
                  style={{
                    padding: "5px 10px",
                    background: "#ff4444",
                    color: "white",
                    border: "none",
                    borderRadius: 4,
                    cursor: "pointer",
                  }}
                >
                  Quitar
                </button>
              </div>
            </div>
          ))}
          <div
            style={{
              marginTop: 15,
              padding: 15,
              background: "#f5f5f5",
              borderRadius: 8,
              display: "flex",
              justifyContent: "space-between",
              fontWeight: "bold",
            }}
          >
            <span>Total:</span>
            <span>${calcularTotal().toLocaleString("es-CL")}</span>
          </div>
        </div>
      )}

      <button
        onClick={enviarPedido}
        disabled={pedido.length === 0 || enviando}
        style={{
          marginTop: 20,
          padding: "15px 30px",
          background: pedido.length === 0 || enviando ? "#ccc" : "#000",
          color: "white",
          border: "none",
          borderRadius: 8,
          cursor: pedido.length === 0 || enviando ? "not-allowed" : "pointer",
          fontSize: "1.1em",
          fontWeight: "bold",
          width: "100%",
        }}
      >
        {enviando ? "Enviando..." : "Enviar pedido"}
      </button>

      {/* Sección de pagos - solo aparece si hay un pedido confirmado */}
      {pedidoIdConfirmado && pedidoConfirmado && (() => {
        const valores = calcularValoresPago();
        const saldos = Array.isArray(pedidoConfirmado.saldos) ? pedidoConfirmado.saldos : [];
        
        return (
          <div style={{ marginTop: 30, padding: 20, background: "#f9f9f9", borderRadius: 12 }}>
            <h2 style={{ marginTop: 0 }}>Estado del Pago</h2>
            
            {/* Barra de progreso */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontWeight: "bold" }}>Progreso del pago</span>
                <span style={{ fontWeight: "bold", color: valores.porcentaje === 100 ? "#4CAF50" : "#666" }}>
                  {valores.porcentaje}% pagado
                </span>
              </div>
              <div style={{ 
                width: "100%", 
                height: 24, 
                background: "#e0e0e0", 
                borderRadius: 12,
                overflow: "hidden"
              }}>
                <div style={{
                  width: `${valores.porcentaje}%`,
                  height: "100%",
                  background: valores.porcentaje === 100 ? "#4CAF50" : "#2196F3",
                  transition: "width 0.3s ease",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "white",
                  fontSize: "0.85em",
                  fontWeight: "bold"
                }}>
                  {valores.porcentaje > 10 && `${valores.porcentaje}%`}
                </div>
              </div>
            </div>

            {/* Detalle de montos */}
            <div style={{ marginBottom: 20, padding: 15, background: "white", borderRadius: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span>Total del pedido:</span>
                <span style={{ fontWeight: "bold" }}>
                  ${((pedidoConfirmado.total_original || pedidoConfirmado.total_clp || 0)).toLocaleString("es-CL")}
                </span>
              </div>
              {valores.propinaTotal > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, color: "#666" }}>
                  <span>Propina total:</span>
                  <span>${valores.propinaTotal.toLocaleString("es-CL")}</span>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span>Total pagado:</span>
                <span style={{ fontWeight: "bold", color: "#4CAF50" }}>
                  ${valores.pagado.toLocaleString("es-CL")}
                </span>
              </div>
              <div style={{ 
                display: "flex", 
                justifyContent: "space-between", 
                paddingTop: 8,
                borderTop: "2px solid #eee",
                marginTop: 8
              }}>
                <span style={{ fontWeight: "bold" }}>Pago pendiente:</span>
                <span style={{ fontWeight: "bold", color: valores.pendiente > 0 ? "#f44336" : "#4CAF50" }}>
                  ${valores.pendiente.toLocaleString("es-CL")}
                </span>
              </div>
            </div>

            {/* Lista de pagos individuales */}
            {saldos.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <h3 style={{ fontSize: "1.1em", marginBottom: 10 }}>Pagos realizados:</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {saldos.map((pago, index) => (
                    <div 
                      key={index}
                      style={{
                        padding: 12,
                        background: "white",
                        borderRadius: 8,
                        border: "1px solid #ddd"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <span style={{ fontWeight: "bold" }}>{pago.persona || "Cliente"}</span>
                        <span style={{ fontWeight: "bold" }}>
                          ${((pago.monto || 0) + (pago.propina || 0)).toLocaleString("es-CL")}
                        </span>
                      </div>
                      <div style={{ fontSize: "0.85em", color: "#666" }}>
                        Monto: ${(pago.monto || 0).toLocaleString("es-CL")}
                        {pago.propina > 0 && (
                          <> · Propina: ${(pago.propina || 0).toLocaleString("es-CL")}</>
                        )}
                        {pago.fecha && (
                          <> · {new Date(pago.fecha).toLocaleString("es-CL")}</>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Botones de pago - Fase 3 Paso 6: Pagos Mixtos */}
            {valores.pendiente > 0 && (
              <div style={{ marginTop: 20 }}>
                <h3 style={{ fontSize: "1em", marginBottom: 15 }}>Opciones de Pago:</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {/* Botón Pagar con Flow */}
                  <button
                    onClick={pagarConFlow}
                    disabled={procesandoPago}
                    style={{
                      width: "100%",
                      padding: "15px 30px",
                      background: procesandoPago ? "#ccc" : "#4CAF50",
                      color: "white",
                      border: "none",
                      borderRadius: 8,
                      cursor: procesandoPago ? "not-allowed" : "pointer",
                      fontSize: "1em",
                      fontWeight: "bold",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 10,
                    }}
                  >
                    {procesandoPago ? "Procesando..." : "💳 Pagar con Flow"}
                  </button>

                  {/* Botón Pagar con POS físico */}
                  <button
                    onClick={() => {
                      // Mostrar QR con mensaje para llamar al mesero
                      const qrMensaje = "Llama al mesero para pagar";
                      alert(`📱 ${qrMensaje}\n\nEl mesero registrará tu pago en el sistema POS físico.`);
                    }}
                    disabled={procesandoPago}
                    style={{
                      width: "100%",
                      padding: "15px 30px",
                      background: procesandoPago ? "#ccc" : "#FF9800",
                      color: "white",
                      border: "none",
                      borderRadius: 8,
                      cursor: procesandoPago ? "not-allowed" : "pointer",
                      fontSize: "1em",
                      fontWeight: "bold",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 10,
                    }}
                  >
                    🏪 Pagar con POS físico
                  </button>
                </div>
                <div style={{ 
                  marginTop: 15, 
                  padding: 12, 
                  background: "#E3F2FD", 
                  borderRadius: 8,
                  fontSize: "0.9em",
                  color: "#1976D2"
                }}>
                  <strong>💡 Nota:</strong> Si eliges POS físico, el mesero registrará tu pago y la mesa cambiará a estado "pagado" automáticamente.
                </div>
              </div>
            )}

            {/* Botón de pago parcial (mantener para compatibilidad) */}
            {valores.pendiente > 0 && (
              <div style={{ marginTop: 15 }}>
                <button
                  onClick={() => setMostrarModalPagoParcial(true)}
                  disabled={procesandoPago}
                  style={{
                    width: "100%",
                    padding: "12px 24px",
                    background: procesandoPago ? "#ccc" : "#2196F3",
                    color: "white",
                    border: "none",
                    borderRadius: 8,
                    cursor: procesandoPago ? "not-allowed" : "pointer",
                    fontSize: "0.9em",
                    fontWeight: "bold",
                  }}
                >
                  💰 Pagar Parcial (opcional)
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {/* Modal de pago parcial */}
      {mostrarModalPagoParcial && pedidoConfirmado && (() => {
        const valores = calcularValoresPago();
        const totalOriginal = pedidoConfirmado.total_original || pedidoConfirmado.total_clp || 0;
        
        return (
          <div style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 20
          }}>
            <div style={{
              background: "white",
              borderRadius: 12,
              padding: 30,
              maxWidth: 500,
              width: "100%",
              maxHeight: "90vh",
              overflow: "auto"
            }}>
              <h2 style={{ marginTop: 0, marginBottom: 20 }}>Pagar Parcial</h2>

              {/* Tipo de monto */}
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", marginBottom: 8, fontWeight: "bold" }}>
                  Tipo de pago:
                </label>
                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    onClick={() => setTipoMonto('exacto')}
                    style={{
                      flex: 1,
                      padding: 10,
                      background: tipoMonto === 'exacto' ? "#2196F3" : "#f0f0f0",
                      color: tipoMonto === 'exacto' ? "white" : "black",
                      border: "none",
                      borderRadius: 8,
                      cursor: "pointer",
                      fontWeight: "bold"
                    }}
                  >
                    Monto Exacto
                  </button>
                  <button
                    onClick={() => setTipoMonto('porcentaje')}
                    style={{
                      flex: 1,
                      padding: 10,
                      background: tipoMonto === 'porcentaje' ? "#2196F3" : "#f0f0f0",
                      color: tipoMonto === 'porcentaje' ? "white" : "black",
                      border: "none",
                      borderRadius: 8,
                      cursor: "pointer",
                      fontWeight: "bold"
                    }}
                  >
                    Porcentaje
                  </button>
                </div>
              </div>

              {/* Input de monto */}
              {tipoMonto === 'exacto' ? (
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: "block", marginBottom: 8, fontWeight: "bold" }}>
                    Monto a pagar (máx: ${valores.pendiente.toLocaleString("es-CL")}):
                  </label>
                  <input
                    type="text"
                    value={montoInput}
                    onChange={(e) => setMontoInput(e.target.value)}
                    placeholder="Ej: 15000"
                    style={{
                      width: "100%",
                      padding: 12,
                      border: "1px solid #ddd",
                      borderRadius: 8,
                      fontSize: "1em"
                    }}
                  />
                </div>
              ) : (
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: "block", marginBottom: 8, fontWeight: "bold" }}>
                    Porcentaje del total (máx: 100%):
                  </label>
                  <input
                    type="number"
                    value={porcentajeInput}
                    onChange={(e) => setPorcentajeInput(e.target.value)}
                    placeholder="Ej: 50"
                    min="0"
                    max="100"
                    style={{
                      width: "100%",
                      padding: 12,
                      border: "1px solid #ddd",
                      borderRadius: 8,
                      fontSize: "1em"
                    }}
                  />
                  {porcentajeInput && (
                    <p style={{ marginTop: 5, color: "#666", fontSize: "0.9em" }}>
                      Equivale a: ${Math.round((totalOriginal * parseFloat(porcentajeInput || 0)) / 100).toLocaleString("es-CL")}
                    </p>
                  )}
                </div>
              )}

              {/* Propina */}
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", marginBottom: 8, fontWeight: "bold" }}>
                  Propina:
                </label>
                <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
                  <button
                    onClick={() => {
                      setTipoPropina('sugerida');
                      setPropinaInput('10');
                    }}
                    style={{
                      flex: 1,
                      padding: 8,
                      background: tipoPropina === 'sugerida' && propinaInput === '10' ? "#4CAF50" : "#f0f0f0",
                      color: tipoPropina === 'sugerida' && propinaInput === '10' ? "white" : "black",
                      border: "none",
                      borderRadius: 8,
                      cursor: "pointer"
                    }}
                  >
                    10%
                  </button>
                  <button
                    onClick={() => {
                      setTipoPropina('sugerida');
                      setPropinaInput('12');
                    }}
                    style={{
                      flex: 1,
                      padding: 8,
                      background: tipoPropina === 'sugerida' && propinaInput === '12' ? "#4CAF50" : "#f0f0f0",
                      color: tipoPropina === 'sugerida' && propinaInput === '12' ? "white" : "black",
                      border: "none",
                      borderRadius: 8,
                      cursor: "pointer"
                    }}
                  >
                    12%
                  </button>
                  <button
                    onClick={() => {
                      setTipoPropina('sugerida');
                      setPropinaInput('15');
                    }}
                    style={{
                      flex: 1,
                      padding: 8,
                      background: tipoPropina === 'sugerida' && propinaInput === '15' ? "#4CAF50" : "#f0f0f0",
                      color: tipoPropina === 'sugerida' && propinaInput === '15' ? "white" : "black",
                      border: "none",
                      borderRadius: 8,
                      cursor: "pointer"
                    }}
                  >
                    15%
                  </button>
                  <button
                    onClick={() => {
                      setTipoPropina('personalizada');
                      setPropinaInput('');
                    }}
                    style={{
                      flex: 1,
                      padding: 8,
                      background: tipoPropina === 'personalizada' ? "#2196F3" : "#f0f0f0",
                      color: tipoPropina === 'personalizada' ? "white" : "black",
                      border: "none",
                      borderRadius: 8,
                      cursor: "pointer"
                    }}
                  >
                    Personalizada
                  </button>
                </div>
                {tipoPropina === 'personalizada' && (
                  <input
                    type="text"
                    value={propinaInput}
                    onChange={(e) => setPropinaInput(e.target.value)}
                    placeholder="Monto de propina"
                    style={{
                      width: "100%",
                      padding: 12,
                      border: "1px solid #ddd",
                      borderRadius: 8,
                      fontSize: "1em"
                    }}
                  />
                )}
              </div>

              {/* Persona (opcional) */}
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", marginBottom: 8, fontWeight: "bold" }}>
                  Nombre de quien paga (opcional):
                </label>
                <input
                  type="text"
                  value={personaInput}
                  onChange={(e) => setPersonaInput(e.target.value)}
                  placeholder="Ej: Juan Pérez"
                  style={{
                    width: "100%",
                    padding: 12,
                    border: "1px solid #ddd",
                    borderRadius: 8,
                    fontSize: "1em"
                  }}
                />
              </div>

              {/* Botones del modal */}
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  onClick={() => {
                    setMostrarModalPagoParcial(false);
                    setMontoInput('');
                    setPorcentajeInput('');
                    setPropinaInput('');
                    setPersonaInput('');
                    setTipoMonto('exacto');
                    setTipoPropina('sugerida');
                  }}
                  style={{
                    flex: 1,
                    padding: 15,
                    background: "#f0f0f0",
                    color: "black",
                    border: "none",
                    borderRadius: 8,
                    cursor: "pointer",
                    fontSize: "1em",
                    fontWeight: "bold"
                  }}
                >
                  Cancelar
                </button>
                <button
                  onClick={pagarParcial}
                  disabled={procesandoPago}
                  style={{
                    flex: 1,
                    padding: 15,
                    background: procesandoPago ? "#ccc" : "#4CAF50",
                    color: "white",
                    border: "none",
                    borderRadius: 8,
                    cursor: procesandoPago ? "not-allowed" : "pointer",
                    fontSize: "1em",
                    fontWeight: "bold"
                  }}
                >
                  {procesandoPago ? "Procesando..." : "Pagar"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal de reserva */}
      {mostrarModalReserva && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0, 0, 0, 0.5)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1000,
          padding: 20
        }}>
          <div style={{
            background: "white",
            borderRadius: 12,
            padding: 30,
            maxWidth: 500,
            width: "100%",
            maxHeight: "90vh",
            overflow: "auto"
          }}>
            <h2 style={{ marginTop: 0, marginBottom: 20 }}>Reservar Mesa</h2>

            {/* Nombre */}
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: "bold" }}>
                Nombre:
              </label>
              <input
                type="text"
                value={nombreReserva}
                onChange={(e) => setNombreReserva(e.target.value)}
                placeholder="Ej: Juan Pérez"
                style={{
                  width: "100%",
                  padding: 12,
                  border: "1px solid #ddd",
                  borderRadius: 8,
                  fontSize: "1em"
                }}
              />
            </div>

            {/* Hora de llegada */}
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: "bold" }}>
                Hora de llegada:
              </label>
              <input
                type="datetime-local"
                value={horaReserva}
                onChange={(e) => setHoraReserva(e.target.value)}
                style={{
                  width: "100%",
                  padding: 12,
                  border: "1px solid #ddd",
                  borderRadius: 8,
                  fontSize: "1em"
                }}
              />
            </div>

            {/* Monto a pagar */}
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: "bold" }}>
                Monto a pagar (CLP):
              </label>
              <input
                type="text"
                value={montoReserva}
                onChange={(e) => setMontoReserva(e.target.value)}
                placeholder="Ej: 10000"
                style={{
                  width: "100%",
                  padding: 12,
                  border: "1px solid #ddd",
                  borderRadius: 8,
                  fontSize: "1em"
                }}
              />
              <p style={{ marginTop: 5, color: "#666", fontSize: "0.9em" }}>
                Este monto se cobrará como anticipo para garantizar tu reserva.
              </p>
            </div>

            {/* Botones del modal */}
            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => {
                  setMostrarModalReserva(false);
                  setNombreReserva('');
                  setHoraReserva('');
                  setMontoReserva('');
                }}
                style={{
                  flex: 1,
                  padding: 15,
                  background: "#f0f0f0",
                  color: "black",
                  border: "none",
                  borderRadius: 8,
                  cursor: "pointer",
                  fontSize: "1em",
                  fontWeight: "bold"
                }}
              >
                Cancelar
              </button>
              <button
                onClick={crearReserva}
                disabled={procesandoReserva}
                style={{
                  flex: 1,
                  padding: 15,
                  background: procesandoReserva ? "#ccc" : "#4CAF50",
                  color: "white",
                  border: "none",
                  borderRadius: 8,
                  cursor: procesandoReserva ? "not-allowed" : "pointer",
                  fontSize: "1em",
                  fontWeight: "bold"
                }}
              >
                {procesandoReserva ? "Procesando..." : "Reservar y Pagar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}