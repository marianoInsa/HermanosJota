# Hermanos Jota — E-commerce & Asistente Virtual

Plataforma de comercio electrónico para la mueblería artesanal **Hermanos Jota**, integrada con un asistente virtual especializado en catálogo en tiempo real, materiales, cuidados de madera y políticas comerciales.

![React](https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-Mongoose-47A248?logo=mongodb&logoColor=white)
![Vercel AI SDK](https://img.shields.io/badge/Vercel_AI_SDK-v7-000000?logo=vercel&logoColor=white)
![Azure](https://img.shields.io/badge/Azure-Container_Apps-0078D4?logo=microsoftazure&logoColor=white)

---

## Vista previa

|                       Tienda principal                        |                             Asistente Virtual                              |
| :-----------------------------------------------------------: | :------------------------------------------------------------------------: |
| ![Hero principal de Hermanos Jota](docs/images/hero-home.png) | ![Widget del asistente virtual Hermanos Jota](docs/images/chat-widget.png) |

---

## Capacidades principales

- **E-commerce:** Catálogo con filtros por categoría, vista de detalle, carrito persistente (`localStorage` o backend por usuario), envío gratis desde `$100.000 ARS`, checkout en 2 pasos (envío y pago), historial **Mis compras**, autenticación JWT con roles (`visitante`, `editor`, `administrador`), panel administrativo CRUD, formulario de contacto con reCAPTCHA, mapa de showroom con Leaflet y tema claro/oscuro.
- **Asistente Virtual IA:** Orquestador multi-proveedor (`Groq` con fallback automático a `Gemini`), consulta en vivo de precios/stock contra la base de datos, motor documental RAG con citas de fuentes y memoria de sesión con TTL.

---

## Arquitectura completa y despliegue en Azure

![Diagrama de bloques de la arquitectura completa y despliegue en Azure](./docs/images/arquitectura.png)

---

## Arquitectura del Agente

![Diagrama de bloques de la arquitectura del agente](./docs/images/arquitectura-agente.png)

---

## Flujo completo de compra vía carrito

```mermaid
sequenceDiagram
    actor Usuario
    participant FE as Frontend (React + CarritoContext)
    participant Nginx as Nginx Proxy
    participant BE as Backend API (Express)
    participant DB as MongoDB Atlas

    loop Selección de 1 o varios productos
        Usuario->>FE: Agrega producto o ajusta cantidad (+/-)
        FE->>FE: Recalcula subtotal, envío gratis >= $100.000 y total
        alt Usuario autenticado
            FE->>Nginx: POST /api/carrito/:usuario
            Nginx->>BE: Proxy /api/carrito/:usuario
            BE-->>FE: Carrito actualizado
        else Invitado
            FE->>FE: Persiste carrito en localStorage
        end
    end

    Usuario->>FE: Revisa /carrito, agrega nota y avanza a Checkout
    FE->>FE: Verifica sesión JWT en AuthContext
    FE->>Usuario: Paso 1 (Datos de envío) y Paso 2 (Método de pago)
    Usuario->>FE: Confirma compra

    FE->>Nginx: POST /api/compras (Authorization: Bearer JWT)
    Nginx->>BE: Proxy /api/compras
    BE->>BE: verificarToken + valida productos y campos
    BE->>DB: Compra.save() (genera nroCompra secuencial)
    DB-->>BE: Compra guardada + populate productos
    BE-->>FE: 201 Created { nroCompra, compra }

    FE->>FE: vaciarCarrito() (estado + localStorage/API)
    FE-->>Usuario: Muestra /confirmacion-compra
    Usuario->>FE: Consulta historial en /mis-compras
    FE->>Nginx: GET /api/compras/mis-compras (Bearer JWT)
    Nginx->>BE: Proxy GET /api/compras/mis-compras
    BE->>DB: Compra.find({ usuarioId })
    DB-->>FE: Lista de compras del usuario
```

---

## Flujo completo de consulta del agente y uso de tools

```mermaid
sequenceDiagram
    actor Usuario
    participant CW as ChatWidget
    participant API as Agente API (Express)
    participant Orq as Orquestador
    participant Mem as Memoria (SessionStore)
    participant LLM as Modelo (Groq / Gemini)
    participant Cat as Tool: Catálogo DB
    participant RAG as Tool: RAG

    opt Primera apertura del widget
        CW->>API: POST /agente/warmup
        API->>RAG: GET /health (precalentamiento)
        RAG-->>CW: Estado ready / warming
    end

    Usuario->>CW: Envía consulta
    CW->>API: POST /agente/chat { message, sessionId }
    API->>API: rateLimiter + validateChatRequest
    API->>Orq: handleTurn(message, sessionId)
    Orq->>Mem: getHistory(sessionId)
    Mem-->>Orq: Historial reciente

    Orq->>LLM: generateText(systemPrompt, history, tools) [fallback Groq -> Gemini]

    alt Consulta de precios, stock o catálogo en vivo
        LLM-->>Orq: tool-call consultar_catalogo_db(filtros)
        Orq->>Cat: execute(args)
        Cat->>Cat: Verifica caché TTL o consulta Backend (/api/productos, /api/categories)
        Cat-->>LLM: Productos normalizados + sources
        LLM-->>Orq: Respuesta sintetizada en texto plano
    else Consulta documental (materiales, cuidados, envíos, políticas)
        LLM-->>Orq: tool-call consultar_conocimiento_rag(question)
        Orq->>RAG: POST /api/chat (X-Service-Token + history)
        RAG-->>Orq: Respuesta verificada + sources (stopOnSingleRagCall)
    else Saludo o consulta general
        LLM-->>Orq: Respuesta directa sin tools
    end

    Orq->>Orq: sanitizePlainText(reply)
    Orq->>Mem: appendTurn(sessionId, message, reply)
    Orq-->>API: { sessionId, reply, sources, meta }
    API-->>CW: 200 OK JSON
    CW-->>Usuario: Renderiza respuesta y fuentes desplegables
```

---

## Servicios y documentación

| Servicio                  | Descripción                                                              | Documentación                              |
| :------------------------ | :----------------------------------------------------------------------- | :----------------------------------------- |
| **Backend**               | API REST de productos, categorías, carrito, compras, usuarios y contacto | [`backend/README.md`](./backend/README.md) |
| **Frontend**              | Aplicación SPA en React y reverse proxy Nginx                            | [`client/README.md`](./client/README.md)   |
| **Agente IA**             | Microservicio conversacional multi-LLM con tools de catálogo y RAG       | [`agente/README.md`](./agente/README.md)   |
| **Infraestructura & E2E** | Plantillas Bicep para Azure (`infra/`) y suite Playwright (`e2e/`)       | `infra/` · `e2e/`                          |

---

## Ejecución local rápida

Con Docker Compose desde la raíz del repositorio:

```bash
docker compose up --build
```

Para ejecutar cada servicio de forma independiente y consultar sus variables de entorno, revisar la guía específica en [`backend/README.md`](./backend/README.md), [`client/README.md`](./client/README.md) y [`agente/README.md`](./agente/README.md).
