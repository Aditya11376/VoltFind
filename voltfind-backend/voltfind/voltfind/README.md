# VoltFind API Gateway (Port 8080) ⚡🔀

Reactive **Spring Cloud Gateway (WebFlux)** serving as the single entry point for the **VoltFind EV Charging Station Finder** platform.

It centralizes **CORS enforcement**, **reverse-proxy routing**, **upstream `Host` alignment**, **internal secret injection (`X-Internal-Secret`)**, and **standardized JSON error responses** across all VoltFind microservices.

---

## 🏗️ Architecture & Routes

```
[ React / PWA Frontend (5173 / 4173) ]
                 │
                 ▼  (CORS + Unified /api/* Entry Point)
[ VoltFind API Gateway (Port 8080) ]
                 │
    ┌────────────┼────────────┬──────────────────┐
    ▼            ▼            ▼                  ▼
Auth (8079)  Stations (8081) ContactUs (8083)  Chatbot (8093)
/auth/**     /api/stations/** /api/contact-us   /api/chat
/oauth2/**   /api/location/** (+ Secret + Host) (+ Secret + Host)
```

| Route ID | Incoming Path | Target Service | Filters Applied |
| :--- | :--- | :--- | :--- |
| `auth-service` | `/api/auth/**`, `/api/oauth2/**`, `/api/login/oauth2/**` | `AUTH_SERVICE_URL` (`8079`) | `StripPrefix=1`, optional `X-Internal-Secret`, `Host` (for HTTPS) |
| `stations-service` | `/api/stations/**`, `/api/location/**`, `/api/station-service/**` | `STATIONS_SERVICE_URL` (`8081`) | `X-Internal-Secret`, `Host` (for HTTPS) |
| `contact-us-service` | `/api/contact-us`, `/api/contact-us/**` | `CONTACT_US_SERVICE_URL` | `X-Internal-Secret`, `Host` (for HTTPS) |
| `chatbot-service` | `/api/chat`, `/api/chat/**` | `CHATBOT_SERVICE_URL` | `X-Internal-Secret`, `Host` (for HTTPS) |

---

## 🔒 Environment Configuration

Copy `.env.example` to `.env` for local runs. **Never commit `.env` or real secrets to version control.**

| Variable | Description | Sample / Default |
| :--- | :--- | :--- |
| `PORT` | Gateway HTTP port | `8080` |
| `CORS_ALLOWED_ORIGINS` | Comma-separated frontend origins | `http://localhost:5173,http://localhost:4173` |
| `AUTH_SERVICE_URL` | Base URL for Auth service | `http://localhost:8079` |
| `STATIONS_SERVICE_URL` | Base URL for Stations service | `http://localhost:8081` |
| `CONTACT_US_SERVICE_URL` | Base URL for ContactUs service | `https://contactus-service-vw4f.onrender.com` |
| `CHATBOT_SERVICE_URL` | Base URL for Chatbot service | `https://chatbot-service-xkzw.onrender.com` |
| `STATIONS_INTERNAL_SECRET` | Shared secret for Stations service | `replace-with-stations-internal-secret` |
| `CONTACT_US_INTERNAL_SECRET` | Shared secret for ContactUs service | `replace-with-contactus-internal-secret` |
| `CHATBOT_INTERNAL_SECRET` | Shared secret for Chatbot service | `replace-with-chatbot-internal-secret` |

---

## 📡 Health & Diagnostics

- **`GET /api/health`** — Lightweight WebFlux health probe returning `200 OK` (`{"status":"UP","service":"voltfind-api-gateway","port":8080}`).
- **`GET /actuator/health`** — Spring Boot Actuator health endpoint.

---

## 🛠️ Local Build & Run

```bash
# Run tests
./mvnw clean test

# Package JAR
./mvnw clean package -DskipTests

# Run Gateway
./mvnw spring-boot:run
```

---

## 🐳 Docker Deployment

```bash
docker build -t voltfind-gateway:1.0.0 .
docker run -d -p 8080:8080 --env-file .env voltfind-gateway:1.0.0
```
