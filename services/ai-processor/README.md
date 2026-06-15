# RadSync AI - AI Processor

This service is the heavyweight analytical component of the RadSync AI platform. It is responsible for processing DICOM data, performing volumetric analysis, and orchestrating machine learning workflows via Google Cloud Vertex AI.

## 🚀 Key Responsibilities

-   **Volumetric Analysis:** Processing 3D DICOM stacks to calculate volumes, dimensions, and other clinical metrics.
-   **AI Orchestration:** Managing the lifecycle of inference jobs on Vertex AI, including data preparation and result post-processing.
-   **DICOM Manipulation:** Utilizing specialized Python libraries (PyDICOM, SimpleITK) for advanced medical imaging tasks.
-   **Asynchronous Processing:** Handling long-running analysis tasks triggered by the Signaling Gateway.

## 🛠 Technology Stack

-   **Runtime:** Python 3.11
-   **Framework:** FastAPI
-   **Medical Imaging:** PyDICOM, NumPy
-   **AI/ML:** Google Cloud AI Platform (Vertex AI)
-   **Web Server:** Uvicorn
-   **GCP Integration:** `google-cloud-healthcare`

## 📁 Project Structure

```
.
├── app/                    # FastAPI application source
│   └── main.py             # Entry point and API routes
├── requirements.txt        # Python dependencies
├── Dockerfile              # Containerization for Cloud Run
└── .dockerignore           # Docker ignore rules
```

## ⚙️ Local Development Setup

To run the AI Processor locally:

1.  **Prerequisites:**
    *   Python 3.11+ installed.
    *   `pip` for dependency management.

2.  **Environment Variables:**
    Create a `.env` file in the root of this directory based on your GCP configuration.

3.  **Install Dependencies:**
    ```bash
    pip install -r requirements.txt
    ```

4.  **Run the Service:**
    ```bash
    uvicorn app.main:app --host 0.0.0.0 --port 8080 --reload
    ```

## ☁️ Deployment to Google Cloud Run

This service is deployed as a containerized application.

1.  **Build and Push Image:** Standard Docker build and push workflow.

2.  **Service Configuration:**
    -   **Internal Ingress:** Recommended to be "Internal Only" if only accessed by the Signaling Gateway.
    -   **Service Account:** Requires permissions for Vertex AI and Healthcare DICOM stores.