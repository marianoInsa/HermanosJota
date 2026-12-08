# Propuesta de Integración: Widget de Chat, Agente y ChatBot-RAG — Hermanos Jota

> [!NOTE]
> **Documento en estado de propuesta:** Este plan es una propuesta de diseño inicial de alto nivel y está **sujeto a cambios** antes y durante su implementación.

**Estado:** En progreso (Fases 1 a 4 completadas; Fase 5 futura)  
**Fecha:** 2026-12-07  
**Última actualización:** 2026-12-08  
**Alcance:** Sitio web Hermanos Jota, nuevo microservicio Agente y API de [ChatBot-RAG](https://github.com/marianoInsa/ChatBot-RAG)

---

## 1. Objetivo y Alcance Inicial (v1)

El objetivo es incorporar un widget de chat conversacional en la tienda web de **Hermanos Jota** que permita a los visitantes realizar consultas en lenguaje natural sobre catálogo, materiales, cuidados de maderas, políticas de envío, devoluciones y derechos del consumidor, vinculándose vía API con el motor RAG del proyecto `ChatBot-RAG`.

Para esta primera versión (v1) se define el siguiente alcance:

- **Respuestas en formato estructurado (JSON):** Entrega directa de texto plano y referencias a fuentes documentales, sin streaming en v1.
- **Historial conversacional multi-turno:** Soporte para preguntas de seguimiento manteniendo contexto temporal de la conversación.
- **Fuentes colapsables:** Visualización discreta y desplegable de los documentos o enlaces que respaldan cada respuesta.
- **Precalentamiento ante arranque en frío:** Señal de activación temprana al abrir el widget para mitigar demoras iniciales en entornos que escalan desde cero réplicas.
- **Disponibilidad de modelos:** Uso de Groq como proveedor principal con conmutación automática a Gemini ante fallos, errores de cuota o indisponibilidad, operando con credenciales administradas en servidor.

---

## 2. Arquitectura de Alto Nivel

La solución desacopla la interfaz de usuario, la orquestación inteligente y la recuperación documental en tres capas independientes. El navegador del visitante nunca se comunica directamente con `ChatBot-RAG` ni conoce credenciales de proveedores de modelos.

| Capa                     | Ubicación                                              | Responsabilidad principal                                                                                                                                 |
| :----------------------- | :----------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Widget Frontend**      | Cliente web React (`HermanosJota/client`)              | Interfaz flotante accesible, persistencia de sesión en pestaña, envío de mensajes al mismo origen y renderizado seguro de respuestas y fuentes.           |
| **Microservicio Agente** | Servicio independiente Node.js (`HermanosJota/agente`) | Orquestación de conversación, memoria temporal, conocimiento base de marca, selección de modelo y ejecución de herramientas extensibles.                  |
| **Motor RAG**            | Proyecto externo (`ChatBot-RAG`)                       | Recuperación híbrida sobre el índice documental (catálogo, políticas, guías y fuentes externas), generación con abstención estricta y retorno de fuentes. |

### Flujo conceptual de una consulta

1. **Activación temprana:** Cuando el visitante abre el widget por primera vez en su sesión, el frontend envía una solicitud ligera de precalentamiento al Agente, el cual verifica la disponibilidad de `ChatBot-RAG` en segundo plano.
2. **Recepción en mismo origen:** El navegador envía el mensaje del usuario y el identificador de sesión hacia una ruta proxy del propio servidor web de Hermanos Jota, evitando exposición de infraestructura interna y problemas de CORS en producción.
3. **Orquestación en el Agente:** El Agente recupera el historial reciente de la sesión, incorpora el contexto permanente de la marca y consulta a su modelo de lenguaje (Groq con respaldo automático en Gemini) para decidir si responde directamente (por ejemplo, saludos) o si invoca la herramienta de consulta documental.
4. **Consulta al RAG:** Cuando la pregunta requiere información de negocio o normativa, la herramienta del Agente consulta a `ChatBot-RAG` enviando un token compartido de autenticación entre servicios gestionado como secreto de entorno.
5. **Respuesta y persistencia:** `ChatBot-RAG` ejecuta la búsqueda híbrida y genera la respuesta verificada junto con sus fuentes. El Agente almacena el turno en su memoria temporal y devuelve el resultado limpio al widget.

---

## 3. Diseño del Microservicio Agente (`HermanosJota/agente/`)

El Agente se concibe como un microservicio Node.js independiente (con su propio ciclo de vida, contenedor y despliegue) organizado en cinco módulos principales para facilitar su evolución futura:

- **`orquestador/`:** Coordina el ciclo completo de cada turno: recuperación de memoria, construcción de contexto, decisión del modelo y ejecución controlada de herramientas (con un límite máximo de pasos por turno). Para saludos o consultas simples responde en una sola llamada; cuando en v1 interviene únicamente la herramienta RAG, retorna directamente la respuesta verificada y las fuentes del RAG para minimizar latencia y preservar la política estricta de abstención. En versiones futuras, al combinarse múltiples herramientas, sintetizará los resultados de todas ellas.
- **`modelo/`:** Abstrae el cerebro del Agente detrás de una fábrica de proveedores. Configura Groq como proveedor principal y Gemini como respaldo automático ante fallos o límites de tasa, además de un proveedor determinista simulado para pruebas automatizadas de integración y extremo a extremo sin consumir cuota externa.
  - _El proveedor simulado no debería intentar emular la inteligencia de un LLM: debería reproducir respuestas y comportamientos controlados para verificar la lógica del sistema._
- **`base-de-conocimiento/`:** Almacena el conocimiento persistente del Agente: identidad y tono cordial de Hermanos Jota, reglas de respuesta en español de Argentina en texto plano, directrices anti-alucinación, datos estáticos de cortesía (horarios, canales de contacto alternativos ante contingencias) y sugerencias iniciales para el usuario.
- **`memoria/`:** Administra el conocimiento temporal por identificador de sesión en memoria del proceso. Mantiene una ventana deslizante acotada a los últimos turnos para evitar crecimiento desmedido de contexto y aplica expiración automática por inactividad (TTL) junto con un tope máximo de sesiones activas.
- **`tools/`:** Define un registro extensible de herramientas mediante un contrato uniforme (nombre, descripción, esquema de parámetros y función ejecutora). En v1 registra exclusivamente la herramienta conectada a `ChatBot-RAG`, dejando la estructura preparada para incorporar futuras capacidades como gestión del carrito de compras, consulta de catálogo o stock en tiempo real y búsqueda web.

### Estado de implementación (Fase 2)

- **Implementación:** Microservicio ESM en `HermanosJota/agente/` (`PORT=5000`, `node:22-alpine` multi-stage en `Dockerfile`) construido sobre **Vercel AI SDK v7** (`ai`, `@ai-sdk/groq`, `@ai-sdk/google`), **Zod** y **Express 5**, con proveedor `mock` (`MockLanguageModelV4`), respaldo automático `groq -> gemini` (default `openai/gpt-oss-20b` / `gemini-flash-lite-latest`), memoria en proceso (`TTL=30m`, ventana `<=10` mensajes) y passthrough directo de `consultar_conocimiento_rag` sin doble llamada LLM.
- **Contrato HTTP para Fases 3 y 4 (`/agente/*`):** `GET /health` y `GET /agente/health`, `GET /agente/suggestions`, `POST /agente/warmup` (cooldown anti-tormenta hacia `ChatBot-RAG/health`), `POST /agente/chat` (`{ message, sessionId? }` -> `{ sessionId, reply, sources, meta }`, códigos `400`/`429` con `Retry-After`/`503`/`504`) y `DELETE /agente/session/:sessionId`.
- **Verificación:** 28 tests (6 suites unitarias + 1 suite de integración HTTP con Supertest en Vitest) aprobados con 84,68% de cobertura de sentencias y 84,55% de líneas, además de compilación de imagen de producción (`node:22-alpine`, usuario no-root `node`) y smoke test en contenedor en modo `mock`.

---

## 4. Cambios en el Proyecto `ChatBot-RAG` (Fase 1 — Completada)

Para habilitar el consumo seguro desde el Agente sin afectar la interfaz actual de Streamlit ni las pruebas existentes, se implementaron las siguientes adaptaciones en [ChatBot-RAG](https://github.com/marianoInsa/ChatBot-RAG):

- **Autenticación entre servicios y custodia de credenciales:** Actualmente la API asume que el usuario final envía su propia clave de proveedor en cada petición desde Streamlit. Se incorporará validación en tiempo constante mediante un token compartido de autenticación entre servicios gestionado como secreto de entorno. Las peticiones autenticadas desde el Agente podrán utilizar las credenciales de los proveedores de modelos administradas en servidor; las peticiones sin dicho token seguirán exigiendo clave propia en la solicitud, protegiendo la cuota frente a tráfico público no autorizado y manteniendo compatibilidad total con Streamlit.
- **Selección automática y respaldo de proveedor:** Incorporación de un modo automático que priorice Groq y realice conmutación transparente a Gemini si el proveedor principal falla o agota cuota, informando en la respuesta qué proveedor fue utilizado.
- **Soporte opcional de historial multi-turno:** Ampliación retrocompatible del contrato de entrada para aceptar un historial acotado de mensajes previos. Cuando el historial esté ausente, el prompt y el flujo permanecerán idénticos al comportamiento actual para no alterar las métricas evaluadas sobre el conjunto de referencia; cuando esté presente, enriquecerá la consulta de recuperación y el contexto para resolver preguntas de seguimiento.
- **Ejecución no bloqueante:** Traslado de la generación síncrona del modelo hacia un hilo de trabajo dedicado dentro del servidor asíncrono, evitando bloquear el bucle de eventos y garantizando que las sondas de salud respondan con agilidad bajo carga.
- **Control de abuso y validación de entrada:** Limitación de tasa por origen/cliente con respuesta estándar de exceso de solicitudes, validación estricta de longitud máxima de preguntas e historial, rechazo de entradas vacías e incorporación de credenciales y parámetros de entorno como secretos administrados en la plataforma de despliegue.

### Estado de implementación (Fase 1)

- **Integración:** Mergeada a `main` en [PR #15](https://github.com/marianoInsa/ChatBot-RAG/pull/15) ([`f5256c9`](https://github.com/marianoInsa/ChatBot-RAG/commit/f5256c90a6a0d06389804ceaf31a4cc7b196c3e1)) con pipeline CI/CD en verde (Semgrep, Ruff, 173 unit tests con 89,73% de cobertura, 15 tests de integración FAISS y E2E en contenedor).
- **Contrato para Fase 2 (`POST /api/chat`):** Headers S2S `X-Service-Token` (obligatorio para `model_provider: "auto"` y claves de servidor) y `X-Client-Id` (aislamiento de cuota por visitante, ambos excluidos de CORS); entrada retrocompatible con `history` opcional (`<= 10` mensajes) y `question` (`<= 1000` caracteres); respuesta JSON con `response`, `sources` y `provider_used` (`groq` | `gemini` | `ollama` | `null`), además de códigos `401`/`422`/`429` (`Retry-After`)/`503`.
- **Infraestructura:** Parámetros seguros opcionales y nombres de secretos parametrizados en despliegue, sin credenciales ni nombres fijos en el repositorio.

---

## 5. Estándares y Mejores Prácticas del Widget Web

El diseño del componente en React sigue lineamientos de **Modern Web Guidance**, **WCAG 2.2** y seguridad aplicada a interfaces de IA:

### Experiencia de Usuario (UX) e Interacción

- **Lanzador no intrusivo:** Botón flotante en la esquina inferior derecha con jerarquía visual coherente y prioridad de apilamiento calibrada para no solaparse con la cabecera, el carrito lateral ni las notificaciones del sistema.
- **Panel no modal:** El chat se despliega sin bloquear la navegación ni oscurecer la tienda, permitiendo al visitante recorrer productos mientras consulta. En pantallas móviles se adapta como hoja inferior amplia para convivir cómodamente con el teclado virtual.
- **Guía inicial y controles claros:** Mensaje de bienvenida con botones rápidos de preguntas frecuentes (chips), botón para iniciar una nueva conversación, botón para copiar respuestas, contador discreto de caracteres, botón de cancelación durante esperas, botón de reintento con enlace alternativo a la página de contacto ante errores y aviso progresivo si el arranque en frío supera unos segundos.
- **Desplazamiento inteligente:** Desplaza automáticamente hacia el último mensaje solo si el usuario se encuentra al final de la conversación, evitando interrumpir la lectura manual de mensajes anteriores.
- **Identidad visual:** Adopta las variables de color, tipografía y tema claro/oscuro ya definidos en la aplicación.

### Accesibilidad (WCAG 2.2)

- **Semántica nativa:** Uso del elemento nativo de diálogo en modo popover manual para promover el panel a la capa superior con respaldo progresivo para navegadores sin soporte nativo y respeto estricto a las preferencias de movimiento reducido.
- **Regiones vivas sin ruido:** Contenedor del historial marcado como registro de conversación con anuncios corteses únicamente para mensajes finalizados, separando el indicador visual de carga en un estado independiente para evitar lecturas repetitivas en lectores de pantalla.
- **Teclado, foco y composición:** Etiquetas explícitas asociadas al campo de texto, traslado de foco al abrir y retorno automático al botón lanzador al cerrar (incluyendo cierre con la tecla Escape), y envío seguro con Enter que respeta la composición de métodos de entrada (IME) permitiendo saltos de línea con Mayúsculas + Enter.

### Seguridad y Privacidad

- **Cero secretos en navegador:** Toda comunicación se realiza contra rutas del mismo origen hacia el servidor web de Hermanos Jota.
- **Prevención de XSS:** Las respuestas del asistente se renderizan exclusivamente como texto plano en la interfaz (sin inyección de HTML). Los enlaces incluidos en las fuentes desplegables se validan estrictamente para aceptar únicamente protocolos HTTP/HTTPS seguros.
- **Persistencia acotada:** El historial visible y el identificador de sesión se guardan en el almacenamiento de sesión de la pestaña del navegador para sobrevivir a la navegación entre rutas y recargas, eliminándose automáticamente al cerrar la pestaña.
- **Protección contra abuso:** Limitación de tamaño de mensajes y control de frecuencia de peticiones tanto en el Agente como en `ChatBot-RAG`.

### Estado de implementación (Fase 3)

- **Widget React (`HermanosJota/client/`):** Componentes y utilidades `ChatWidget.js`, `ChatWidget.css`, `chatAgentService.js`, `chatStorage.js` y `AGENTE_BASE_URL` (`/agente` por defecto) en `config/api.js`, montado en `App.js`.
- **Accesibilidad, UX y seguridad:** Panel no modal `<dialog popover="manual">` sin oscurecer la pantalla, foco automático, cierre por botón `"Cerrar"` o `Escape`, precalentamiento único al abrir, chips iniciales, encabezado compacto con botón `+` ("Nueva conversación"), avatares y timestamps, cancelación con `AbortController`, aviso de arranque en frío (>4s), reintento/enlace a `/contacto`, manejo seguro de IME, límite de 500 caracteres, renderizado en texto plano y fuentes HTTP/HTTPS sanitizadas en `<details>`.
- **Verificación:** 14 suites (46 tests en total, incluidos 9 tests de componente y accesibilidad en `ChatWidget.test.js`) y build de producción estricto (`CI=true`) aprobados sin advertencias.

---

## 6. Integración Operativa y Estrategia de Validación

- **Enrutamiento en proxy inverso:** El servidor web del frontend enruta las peticiones del prefijo del agente hacia el microservicio Agente con tiempos de espera amplios capaces de absorber el arranque en frío de `ChatBot-RAG`.
- **Entornos y despliegue:** Incorporación del servicio Agente en la orquestación local de contenedores, en la configuración de pruebas de integración continua (usando el modo simulado sin dependencia de cuotas externas) y como aplicación de contenedores adicional en la infraestructura declarativa y el flujo automatizado de publicación y despliegue con reversión automática ante fallos.
- **Validación en cuatro niveles:**
  1. **Pruebas de `ChatBot-RAG`:** Linter, pruebas unitarias con umbral de cobertura e integración sobre el índice documental real cubriendo autenticación entre servicios, respaldo Groq → Gemini, historial multi-turno y limitación de tasa.
  2. **Pruebas del Agente:** Pruebas unitarias de orquestador, fábrica de modelos, memoria con expiración, registro de herramientas, herramienta RAG y limitador, más pruebas de integración HTTP.
  3. **Pruebas del Frontend:** Pruebas de componente validando apertura/cierre, foco, manejo seguro de teclado/IME, chips, fuentes sanitizadas, almacenamiento de sesión y cancelación.
  4. **Pruebas E2E y manuales:** Flujo completo en navegador verificando navegación entre rutas, modo claro/oscuro, vista móvil, navegación exclusiva por teclado y conmutación real ante fallo del proveedor principal.

### Estado de implementación (Fase 4)

- **Proxy y orquestación de contenedores:** `client/nginx/default.conf.template`, `40-env-config.sh` y `client/Dockerfile` exponen `/agente/` en el mismo origen hacia `AGENTE_URL` con timeouts amplios; `docker-compose.yml` y `docker-compose.ci.yml` incorporan el servicio `agente`.
- **Infraestructura y CI/CD:** `infra/main.bicep` e `infra/deploy.ps1` agregan la Container App `agente` con secretos parametrizados; `.github/workflows/ci-cd.yml` suma el job `agente-ci`, build/healthcheck en `e2e-regression`, publicación en GHCR y rollout/rollback en Azure.
- **Suite E2E (`e2e/tests/chatbot-widget.spec.js`):** Cubre warmup, chips y fuentes colapsables en mismo origen, persistencia entre rutas/recargas, limpieza de sesión, modo oscuro, vista móvil y navegación exclusiva por teclado.

---

## 7. Hoja de Ruta Propuesta (Fases)

| Fase                | Componente / Proyecto | Estado                                                                                 | Entregable principal                                                                                                                                                                     |
| :------------------ | :-------------------- | :------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fase 1**          | `ChatBot-RAG`         | Completada ([PR #15](https://github.com/marianoInsa/ChatBot-RAG/pull/15))              | Autenticación entre servicios, conmutación automática Groq → Gemini, historial opcional, ejecución no bloqueante, limitación de tasa, secretos en infraestructura y pruebas.             |
| **Fase 2**          | `HermanosJota/agente` | Completada (`HermanosJota/agente/`)                                                    | Microservicio Node.js con Vercel AI SDK v7 + Zod + Express 5 (`orquestador/`, `modelo/`, `base-de-conocimiento/`, `memoria/`, `tools/`), endpoints `/agente/*`, `Dockerfile` y 28 pruebas Vitest/Supertest. |
| **Fase 3**          | `HermanosJota/client` | Completada (`HermanosJota/client/`)                                                    | Widget flotante accesible en React, estilos claro/oscuro, persistencia en sesión de pestaña, controles de UX y pruebas unitarias.                                                        |
| **Fase 4**          | Infraestructura y E2E | Completada                                                                             | Proxy inverso en servidor web, compose local y CI, plantilla de infraestructura en la nube, pipeline CI/CD y suite E2E en navegador.                                                     |
| **Fase 5 (Futura)** | Evolución del Agente  | Planificada                                                                            | Incorporación progresiva de nuevas herramientas en `tools/` (gestión de carrito, consulta de stock en vivo, búsqueda web) sobre el registro ya establecido.                              |
