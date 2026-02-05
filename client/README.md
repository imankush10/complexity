## Complexity Frontend

Modern Next.js UI for the Python research backend.

### Setup

1. Install dependencies:

```bash
npm install
```

2. Configure the backend URL (defaults to http://localhost:8000):

```bash
setx NEXT_PUBLIC_API_BASE_URL http://localhost:8000
```

3. Start the frontend:

```bash
npm run dev
```

### Backend Contract

The UI expects a POST endpoint at `${NEXT_PUBLIC_API_BASE_URL}/ask` that accepts:

```json
{ "query": "your question" }
```

And returns JSON shaped like:

```json
{
  "answer": "...",
  "sources": "...",
  "queries": ["..."]
}
```
