# RadSync AI - Backend TODO Tracker

This document outlines key features and improvements pending for the RadSync AI backend services, with a focus on security, compliance, and operational robustness.

## 🚀 Core Features & Enhancements

### 1. Audit Table / Audit Logging (🏗️ In Progress)
-   **Description:** Implement a comprehensive audit logging mechanism to record all significant actions performed by clinicians (e.g., study access, annotation changes, AI inference requests, DICOM uploads). This is crucial for HIPAA compliance and forensic analysis.
-   **Details:**
    -   Log clinician ID, timestamp, action type, affected resource (e.g., `StudyInstanceUID`), and outcome.
    -   Integrate with GCP Cloud Logging for centralized storage and analysis.
    -   Ensure logs are immutable and retained for the required period.

### 2. Role-Based Access Control (RBAC) (🏗️ In Progress)
-   **Description:** Implement a robust RBAC system to control what actions authenticated clinicians can perform and which data they can access. This goes beyond simple authentication to define granular permissions.
-   **Details:**
    -   Define roles (e.g., "Radiologist", "Technician", "Admin").
    -   Map roles to specific permissions (e.g., "view all studies", "upload studies", "modify annotations").
    -   Integrate with GCP IAM for managing user identities and their assigned roles.

### 3. OpenID Connect (OIDC) / JWT Verification
-   **Description:** Finalize the authentication middleware in the Signaling Gateway to fully verify OIDC tokens (JWTs) issued by an identity provider (e.g., Google Identity Platform, IAP). This is a critical step for securing the WebSocket connections and proxy endpoints.
-   **Details:**
    -   Implement cryptographic verification of JWT signatures and claims (e.g., issuer, audience, expiration).
    -   Extract clinician identity from the verified token and attach it to the `socket.data` object for use in audit logging and RBAC checks.
    -   Ensure proper error handling for invalid, expired, or missing tokens.