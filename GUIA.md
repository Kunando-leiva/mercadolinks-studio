# MercadoLinks Studio

PWA estática (HTML/CSS/JS) desplegada en Vercel. Los registros se guardan en localStorage del navegador; exportá respaldos regularmente.

## Variables de entorno en Vercel
En Project → Settings → Environment Variables:
- `GEMINI_API_KEY`: clave de Google AI Studio. Solo la usa el servidor.
- `STUDIO_ACCESS_KEY`: secreto aleatorio largo que también se ingresa en Ajustes de la app.
- `GEMINI_MODEL`: por ejemplo `gemini-2.5-flash`, si está habilitado para tu clave.

Aplicar a Production (y Preview si corresponde) y ejecutar Redeploy después de guardarlas. No pegar la API Key de Google en el navegador.

## Campañas por evento
En Plan semanal indicá fecha inicial, nombre de campaña y fecha principal del evento (opcional). Elegí los canales. Cada día queda clasificado como Previa, Día del evento o Seguimiento según su relación con la fecha central. Instagram recibe un guion de tres historias; WhatsApp un mensaje y una placa. Los borradores nunca se publican solos.

La IA no debe inventar precios, descuentos, stock, comisiones, ventas ni enlaces. En el día del evento solo debe comunicar ofertas verificadas; en caso contrario, invita a consultar el precio actualizado.

## Seguridad y límites
`/api/generate` valida `STUDIO_ACCESS_KEY` y usa `GEMINI_API_KEY` desde variables del servidor. El navegador solo recibe la clave de acceso de Studio durante la sesión. No publicar secretos en GitHub.
Aprobación y publicación manuales. Los datos de productos y publicaciones permanecen en el navegador; no hay sincronización multi-dispositivo.

## Instalación
Importar el repositorio en Vercel como Other, sin build command y con directorio raíz. En iPhone abrir en Safari → Compartir → Agregar a pantalla de inicio.
