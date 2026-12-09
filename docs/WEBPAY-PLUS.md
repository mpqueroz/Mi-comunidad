# Webpay Plus — integración por etapas

Alcance propuesto: licencia anual de Mi Comunidad Digital; no gastos comunes de residentes. Mantener Mercado Pago. Esta rama todavía no habilita ningún cobro ni cambia producción.

## Incluido
- Adaptador de servidor para REST Webpay Plus normal, v1.2, con creación, confirmación y estado.
- Validaciones estrictas de destino, orden, sesión, monto y autorización.
- Pruebas unitarias sin credenciales reales, sin llamadas externas.

## Antes de activar
1. Extraer contexto de autorización y validación tributaria compartidos de Mercado Pago sin cambiar sus reglas. Usar el precio de servidor MC_PLAN_ANUAL_CLP, nunca el del navegador.
2. Coordinar ambos proveedores con el mismo bloqueo transaccional por comunidad y ciclo de licencia. No permitir otra pasarela mientras una orden pueda todavía cobrar. Mantener tratamiento conservador de resultados inciertos y reconciliación.
3. Registrar proveedor, entorno, orden, sesión y token de forma privada, con reglas que denieguen accesos cliente. Usar identificadores de pago con namespace y mantener compatibilidad con órdenes históricas de Mercado Pago. No guardar datos de tarjeta.
4. Crear funciones Firebase de inicio y retorno GET/POST, con secretos MC_TBK_COMMERCE_CODE, MC_TBK_API_KEY, configuración de entorno explícita y URL de retorno fija. Aislar pruebas de licencias reales. Validar token contra orden persistida; confirmar en Webpay del lado servidor, nunca a partir de datos del navegador. Manejar cancelación, expiración, recuperación de confirmación incierta y conciliación.
5. Aplicar renovación de doce meses una sola vez en transacción Firestore tras validar respuesta autorizada, monto, sesión y orden. Registrar estado y reversiones; no modificar licencias suspendidas automáticamente.
6. Añadir selector de medio de pago al formulario tributario y enviar formulario POST con token_ws a la URL Webpay validada; ajustar CSP form-action con los hosts exactos y mantener las otras restricciones. Mostrar comprobante y estado del servidor sin exponer tokens en historial o logs.
7. Separar conciliación, revisión y reembolso por proveedor; preservar la lógica de Mercado Pago. No reutilizar endpoints de revisión MP para órdenes Webpay.
8. Ejecutar regresiones de Mercado Pago, pruebas Firestore y pruebas de integración Webpay: aprobación, rechazo, abandono, reintentos, callback duplicado, monto incorrecto, suspensiones, renovación y reversos. Validar en sandbox antes de configurar credenciales productivas.

Documentación oficial:
- https://transbankdevelopers.com/documentacion/webpay-plus
- https://transbankdevelopers.com/referencia/webpay
- https://transbankdevelopers.com/documentacion/como_empezar

No colocar claves productivas en GitHub, HTML, JavaScript cliente ni conversaciones. Contratar y habilitar Webpay Plus con Transbank antes de cobrar de verdad.
