/**
 * Tipos de intenciones que puede detectar el Intent Engine
 */
export enum IntentType {
  ASK_MENU = 'ask_menu',
  ASK_INGREDIENTS = 'ask_ingredients',
  ASK_TIME = 'ask_time',
  CREATE_ORDER = 'create_order',
  MODIFY_ORDER = 'modify_order',
  CANCEL_ORDER = 'cancel_order',
  ASK_STATUS = 'ask_status',
  ASK_BILL = 'ask_bill',
  PAY = 'pay',
  RESERVATION = 'reservation',
  COMPLAINT = 'complaint',
  GREETING = 'greeting',
  FALLBACK = 'fallback',
}

/**
 * Datos parseados que pueden venir con una intención
 */
export interface ParsedData {
  // Para pedidos
  item_id?: string;
  item_name?: string;
  quantity?: number;
  notes?: string;
  
  // Para reservas
  reservation_date?: string; // ISO date string
  reservation_time?: string; // HH:mm format
  party_size?: number;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  
  // Para quejas
  complaint_type?: string;
  complaint_details?: string;
  
  // Para pagos
  order_id?: string;
  amount?: number;
  
  // Para consultas de tiempo
  order_id_for_time?: string;
  
  // Otros
  [key: string]: any;
}

/**
 * Resultado de la detección de intención
 */
export interface IntentDetectionResult {
  intent: IntentType;
  confidence: number; // 0.0 a 1.0
  parsedData: ParsedData;
}

/**
 * Resultado de la ejecución de una acción
 */
export interface ActionExecutionResult {
  success: boolean;
  message: string;
  data?: any;
  actionExecuted: boolean;
}

