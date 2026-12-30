# MercadoLinks Studio

PWA estática (HTML/CSS/JS) desplegada en Vercel. Los registros se guardan en localStorage del navegador; exportá respaldos regularmente.

## Variables de entorno en Vercel
En Project → Settings → Environment Variables:
- `GEMINI_API_KEY`: clave de Google AI Studio. Solo la usa el servidor.
- `GROQ_API_KEY`: clave de GroqCloud. Solo la usa `/api/groq` en el servidor.

Para Groq: crear la clave en https://console.groq.com/keys, agregar `GROQ_API_KEY` en Vercel (Production y Preview si corresponde) y ejecutar Redeploy. En Ajustes → Motores de inteligencia artificial, elegir GroqCloud, seleccionar GPT OSS 120B y cargar `STUDIO_ACCESS_KEY`. La API Key de Groq nunca se pega en el navegador ni se guarda en localStorage.

El plan Free de Groq tiene límites de solicitudes y tokens por modelo. La aplicación guarda cada publicación al terminar; una reparación de JSON puede consumir una solicitud adicional. Si Groq devuelve HTTP 429, esperar al reinicio de cuota o cambiar temporalmente a Ollama.
- `STUDIO_ACCESS_KEY`: secreto aleatorio largo que también se ingresa en Ajustes de la app.
- `GEMINI_MODEL`: por ejemplo `gemini-2.5-flash`, si está habilitado para tu clave.

Aplicar a Production (y Preview si corresponde) y ejecutar Redeploy después de guardarlas. No pegar la API Key de Google en el navegador.

## Campañas por evento
En Plan semanal elegí una modalidad: solo contenido diario, solo campaña especial o ambas. El contenido diario usa 12:30 y 20:30; la campaña ocupa horarios separados (10:00 y 18:00) para no pisar las publicaciones habituales. Para una campaña indicá nombre y fecha principal del evento. Se generan siete días de borradores y cada pieza de campaña se clasifica como Previa, Día del evento o Seguimiento. Instagram recibe tres placas; WhatsApp una placa y un mensaje. Los borradores nunca se publican solos.

## Identidad visual MercadoLinks
Cada prompt de imagen incluye una descripción fija del personaje: hombre de referencia MercadoLinks, pelo oscuro hacia arriba, barba corta con algunas canas concentradas principalmente en la pera y cadenita fina con una piedrita negra. Estilo cómic, paleta amarilla y negra y cajas amarillas con identidad visual y logo de Mercado Libre. La IA puede variar el producto, el fondo y la composición, pero no debe cambiar el rostro ni los rasgos del personaje. Formato vertical 9:16.

La IA no debe inventar precios, descuentos, stock, comisiones, ventas ni enlaces. En el día del evento solo debe comunicar ofertas verificadas; en caso contrario, invita a consultar el precio actualizado.

## Seguridad y límites
`/api/generate` valida `STUDIO_ACCESS_KEY` y usa `GEMINI_API_KEY` desde variables del servidor. El navegador solo recibe la clave de acceso de Studio durante la sesión. No publicar secretos en GitHub.
Aprobación y publicación manuales. Los datos de productos y publicaciones permanecen en el navegador; no hay sincronización multi-dispositivo.

## Instalación
Importar el repositorio en Vercel como Other, sin build command y con directorio raíz. En iPhone abrir en Safari → Compartir → Agregar a pantalla de inicio.


## Editor de imágenes
En la sección Editor de imagen podés cargar una imagen desde el dispositivo, aplicar una plantilla MercadoLinks o crear capas de texto independientes. Cada capa permite editar texto, tipografía Archivo/Archivo Black, tamaño, color, alineación, fondo, opacidad y posición horizontal/vertical. También podés seleccionar y mover las capas arrastrándolas sobre el lienzo. Exportá el diseño final como PNG. La composición se realiza en el navegador y el texto se dibuja con la tipografía de la aplicación, no con el generador de imágenes. Las imágenes cargadas se procesan localmente y no se guardan automáticamente en la nube.

Los prompts de generación visual ahora solicitan ilustraciones sin letras ni palabras; el texto se incorpora después desde el editor para evitar errores tipográficos del modelo.


## Editor de video
En Editor de video podés cargar hasta 12 fotos, generar un guion desde un prompt con Gemini, editarlo, crear una narración con Gemini TTS, elegir voz y formato vertical/cuadrado/horizontal, generar subtítulos desde el guion y renderizar el video en el navegador. Requiere GEMINI_API_KEY y STUDIO_ACCESS_KEY en Vercel y la clave de Studio cargada en Ajustes. El render se procesa en el dispositivo y requiere mantener la pantalla abierta. La sincronización de subtítulos es estimada y conviene revisarla. La primera versión anima las fotos con movimiento de cámara; no genera movimiento de IA entre imágenes.
