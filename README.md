# Medgemma2 Frontend

Thai & English Medical RAG Web Application built with **Next.js 15 (App Router, `output: 'standalone'`)**, **TypeScript**, and **Tailwind CSS**.

## Architecture Highlight: Zero Build-Time API URLs

This application intentionally does **not** use `NEXT_PUBLIC_API_URL`. Instead, all browser requests go through dynamic server-side Next.js Route Handlers (`export const dynamic = "force-dynamic"`) that read `process.env.BACKEND_URL` at runtime (defaulting to `http://localhost:8000`):

- `GET /api/health` -> `${BACKEND_URL}/health`
- `GET /api/documents` & `POST /api/documents` -> `${BACKEND_URL}/api/documents`
- `DELETE /api/documents/[id]` -> `${BACKEND_URL}/api/documents/{id}`
- `POST /api/chat` -> `${BACKEND_URL}/api/chat`

This allows the exact same immutable Docker image to be promoted seamlessly across Kubernetes namespaces (`medgemma-dev`, `medgemma-prod`) with `BACKEND_URL=http://backend-service:8000`.

## UI Features

- **Knowledge Base Sidebar**: Drag-and-drop uploader for `.pdf`, `.txt`, and `.md`, live backend/model status indicator, uploaded document list with chunk counts and file sizes, and cascade delete.
- **Medical RAG Chat**: Full Thai & English interface, starter sample questions, Markdown + GFM clinical table rendering, `"MedGemma 2 กำลังวิเคราะห์ข้อมูล..."` analyzing indicator, and expandable pill **Source Citations** showing exact filename, chunk index, relevance score, and verbatim snippet.

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Verification

```bash
npm run typecheck
npm run build
```

## CI/CD & GitOps

- Pushing to `develop` validates, builds, pushes `ghcr.io/rag-medgemma2/medgemma2-frontend:dev-<sha>` (`dev-latest`), and updates `dev/frontend.yaml` in `RAG-Medgemma2/Medgemma2-gitops`.
- Pushing to `main` validates, builds, pushes `ghcr.io/rag-medgemma2/medgemma2-frontend:prod-<sha>` (`prod-latest`), and updates `prod/frontend.yaml` in `RAG-Medgemma2/Medgemma2-gitops`.
- Requires repository secret `GITOPS_TOKEN` with `contents: write` on `RAG-Medgemma2/Medgemma2-gitops`.