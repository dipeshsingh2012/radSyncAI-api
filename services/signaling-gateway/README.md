# RadSync AI - Signaling Gateway

This service acts as the real-time communication hub for the RadSync AI platform. It facilitates WebRTC peer-to-peer connections between clinicians and securely proxies requests to Google Cloud Platform (GCP) services, ensuring HIPAA compliance and efficient data handling. It also integrates with a PostgreSQL database via Prisma for audit logging and user management.

## 🚀 Key Responsibilities

-   **WebRTC Signaling:** Manages the exchange of Session Description Protocol (SDP) offers/answers and ICE candidates between clinicians to establish direct peer-to-peer connections.
-   **Real-time Collaboration:** Relays presence and control signals for synchronized viewing states.
-   **GCP Healthcare API Proxy:** Securely proxies QIDO-RS (Query for Studies) and WADO-RS (Retrieve Study Metadata) requests to the GCP Healthcare API. This prevents exposing GCP credentials to the frontend and centralizes authentication.
-   **Secure DICOM Uploads:** Generates Google Cloud Storage (GCS) signed URLs for direct client-to-GCS DICOM uploads, and triggers the GCP Healthcare API to import these files into the DICOM store. This offloads heavy binary transfers from the gateway.
-   **Scalability:** Designed for horizontal scaling on Google Cloud Run using Redis as a Pub/Sub backplane for Socket.io.
-   **Authentication & Authorization:** Includes a Socket.io middleware for OIDC/JWT verification (pending full implementation) and integrates with a database for Role-Based Access Control (RBAC).
-   **Audit Logging:** Records critical clinician actions for HIPAA compliance.

## 🛠 Technology Stack

-   **Runtime:** Node.js (TypeScript)
-   **WebSockets:** Socket.io
-   **Scaling:** Redis (via `ioredis` and `@socket.io/redis-adapter`)
-   **GCP Integration:** `@google-cloud/storage` and `google-auth-library`
-   **Web Server:** Express.js (for health checks, CORS, and WADO-RS binary proxy)
-   **Database:** PostgreSQL (via GCP Cloud SQL)
-   **ORM:** Prisma (for type-safe database interactions)
-   **Validation:** Zod (for robust input validation)
-   **Environment Management:** `dotenv`

## 📁 Project Structure

```
.
├── src/                    # TypeScript source files
│   └── index.ts            # Main application entry point
├── dist/                   # Compiled JavaScript output
├── node_modules/           # Node.js dependencies
├── .env                    # Environment variables (local development)
├── .gitignore              # Git ignore rules
├── .dockerignore           # Docker ignore rules
├── package.json            # Project dependencies and scripts
├── tsconfig.json           # TypeScript configuration
├── Dockerfile              # Docker build instructions for Cloud Run
└── docker-compose.yml      # Local development setup with Redis
```

## ⚙️ Local Development Setup

To run the Signaling Gateway locally, you'll use Docker Compose to manage both the gateway service and a local Redis instance.

1.  **Prerequisites:**
    *   Docker Desktop installed and running.
    *   Node.js and npm (for initial setup and `npm install`).

2.  **Environment Variables:**
    Create a `.env` file in the root of this directory (`./services/signaling-gateway/.env`) based on the `.env.example` (or the content provided in previous steps). **Ensure all `GCP_` and `GCS_BUCKET_NAME` variables are correctly set for your GCP project.**

3.  **Build and Run with Docker Compose:**
    Navigate to this directory (`radsyncai-api/services/signaling-gateway/`) in your terminal and run:
    ```bash
    docker-compose up --build
    ```
    This command will:
    -   Build the `signaling-gateway` Docker image.
    -   Start a `redis` container.
    -   Start the `signaling-gateway` container, linking it to the `redis` service.
    -   The gateway will be accessible at `http://localhost:3000`.

4.  **Stopping the Services:**
    To stop and remove the containers, press `Ctrl+C` in your terminal and then run:
    ```bash
    docker-compose down
    ```

## ☁️ Deployment to Google Cloud Run

This service is designed to be deployed as a containerized application on Google Cloud Run.

1.  **Build Docker Image:**
    ```bash
    docker build -t gcr.io/your-gcp-project-id/radsync-signaling-gateway:latest .
    ```
2.  **Push to Artifact Registry:**
    ```bash
    docker push gcr.io/your-gcp-project-id/radsync-signaling-gateway:latest
    ```
3.  **Deploy to Cloud Run:**
    Use the GCP Console or `gcloud` CLI to deploy the image. Remember to configure:
    -   **Environment Variables:** Set `PORT`, `REDIS_URL` (pointing to a GCP Memorystore instance), `FRONTEND_URL`, and all `GCP_` and `GCS_BUCKET_NAME` variables.
    -   **Session Affinity:** Enable session affinity for the Cloud Run service.
    -   **Service Account:** Ensure the Cloud Run service account has the necessary IAM roles (e.g., `Healthcare DICOM Editor`, `Storage Object Admin`) to interact with the Healthcare API and GCS.

---

*Part of the RadSync AI Backend Services.*