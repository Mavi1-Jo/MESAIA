/**
 * Módulo de Alertas por Email
 * 
 * Envía alertas automáticas por correo electrónico usando nodemailer
 * Configurado con variables de entorno:
 * - ALERT_EMAIL: Email remitente
 * - ALERT_EMAIL_PASSWORD: Contraseña del email
 * - ALERT_EMAIL_TO: Email destinatario (puede ser múltiple separado por comas)
 */

import nodemailer from 'nodemailer';
import appLogger from '@/lib/logger';

// Configuración del transporter de nodemailer
let transporter: nodemailer.Transporter | null = null;

/**
 * Inicializa el transporter de nodemailer
 */
function getTransporter(): nodemailer.Transporter | null {
  if (transporter) {
    return transporter;
  }

  const alertEmail = process.env.ALERT_EMAIL;
  const alertEmailPassword = process.env.ALERT_EMAIL_PASSWORD;
  const alertEmailTo = process.env.ALERT_EMAIL_TO;

  // Validar que las variables estén configuradas
  if (!alertEmail || !alertEmailPassword || !alertEmailTo) {
    appLogger.warn('Variables de entorno de email no configuradas. Alertas por email deshabilitadas.', {
      has_alert_email: !!alertEmail,
      has_alert_email_password: !!alertEmailPassword,
      has_alert_email_to: !!alertEmailTo,
    });
    return null;
  }

  try {
    transporter = nodemailer.createTransport({
      host: process.env.ALERT_EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.ALERT_EMAIL_PORT || '587'),
      secure: process.env.ALERT_EMAIL_SECURE === 'true', // true para 465, false para otros puertos
      auth: {
        user: alertEmail,
        pass: alertEmailPassword,
      },
    });

    appLogger.info('Transporter de email inicializado correctamente');
    return transporter;
  } catch (error) {
    appLogger.error('Error inicializando transporter de email', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return null;
  }
}

/**
 * Envía una alerta por email
 * 
 * @param subject - Asunto del email
 * @param message - Mensaje del email (texto plano)
 * @param htmlMessage - Mensaje del email en HTML (opcional)
 * @param severity - Severidad de la alerta
 */
export async function sendAlertEmail(
  subject: string,
  message: string,
  htmlMessage?: string,
  severity: 'info' | 'warn' | 'error' | 'critical' = 'error'
): Promise<boolean> {
  try {
    const emailTransporter = getTransporter();
    if (!emailTransporter) {
      appLogger.warn('No se puede enviar email: transporter no disponible');
      return false;
    }

    const alertEmailTo = process.env.ALERT_EMAIL_TO;
    if (!alertEmailTo) {
      appLogger.warn('ALERT_EMAIL_TO no configurado');
      return false;
    }

    // Separar múltiples destinatarios
    const recipients = alertEmailTo.split(',').map(email => email.trim());

    // Determinar emoji y color según severidad
    const severityEmoji = {
      info: 'ℹ️',
      warn: '⚠️',
      error: '❌',
      critical: '🚨',
    };

    const severityColor = {
      info: '#2196F3',
      warn: '#FF9800',
      error: '#F44336',
      critical: '#D32F2F',
    };

    const emoji = severityEmoji[severity];
    const color = severityColor[severity];

    // Construir HTML si no se proporciona
    const html = htmlMessage || `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: ${color}; color: white; padding: 20px; border-radius: 5px 5px 0 0; }
            .content { background-color: #f9f9f9; padding: 20px; border: 1px solid #ddd; border-top: none; }
            .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
            .severity-badge { display: inline-block; padding: 5px 10px; border-radius: 3px; background-color: ${color}; color: white; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h2>${emoji} ${subject}</h2>
            </div>
            <div class="content">
              <p><span class="severity-badge">${severity.toUpperCase()}</span></p>
              <p>${message.replace(/\n/g, '<br>')}</p>
              <p><small>Fecha: ${new Date().toLocaleString('es-CL', { timeZone: 'America/Santiago' })}</small></p>
            </div>
            <div class="footer">
              <p>MESA IA - Sistema de Monitoreo Automático</p>
            </div>
          </div>
        </body>
      </html>
    `;

    // Enviar email a todos los destinatarios
    const mailOptions = {
      from: `"MESA IA Alertas" <${process.env.ALERT_EMAIL}>`,
      to: recipients.join(', '),
      subject: `${emoji} [MESA IA] ${subject}`,
      text: message,
      html: html,
    };

    const info = await emailTransporter.sendMail(mailOptions);
    
    appLogger.info('Email de alerta enviado exitosamente', {
      messageId: info.messageId,
      recipients: recipients.length,
      severity,
    });

    return true;
  } catch (error) {
    appLogger.error('Error enviando email de alerta', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      subject,
      severity,
    });
    return false;
  }
}

/**
 * Verifica la configuración del email
 */
export function isEmailConfigured(): boolean {
  return !!(
    process.env.ALERT_EMAIL &&
    process.env.ALERT_EMAIL_PASSWORD &&
    process.env.ALERT_EMAIL_TO
  );
}

export default {
  sendAlertEmail,
  isEmailConfigured,
};

