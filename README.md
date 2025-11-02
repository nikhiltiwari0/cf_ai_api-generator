# cf_ai_api-generator

AI-Powered API Generator that creates REST API endpoints on the fly using natural language descriptions.

## Overview

This project is a developer utility that allows you to describe a REST API endpoint in plain English, and instantly generates and deploys a live, mock version of that API on Cloudflare. The system uses Cloudflare's AI (Llama 3.3) to interpret natural language and generate structured JSON responses.

## Features

- 🤖 **AI-Powered Generation**: Uses Llama 3.3 on Cloudflare Workers AI to convert natural language to JSON
- 🚀 **Instant Deployment**: Generated APIs are immediately available without redeployment
- 💾 **Persistent State**: Uses Durable Objects to store endpoint definitions with strong consistency
- 🌐 **Simple Interface**: Clean web UI for describing and testing endpoints
- ⚡ **Zero Configuration**: Generated endpoints are automatically routed and served

## Architecture

### Components

1. **Frontend (Cloudflare Pages)**: Simple HTML/JS interface for user input
2. **Worker (Cloudflare Workers)**: Coordinates LLM calls and endpoint storage
3. **LLM (Workers AI)**: Llama 3.3 model translates natural language to JSON
4. **State (Durable Objects)**: ApiRouter stores and serves dynamic endpoints

### How It Works

1. User describes an API endpoint in natural language
2. Worker extracts HTTP method and path from description
3. LLM generates appropriate JSON response based on description
4. Durable Object stores the endpoint definition (method:path → response)
5. All future requests to that endpoint are served from Durable Object storage

## Setup Instructions

### Prerequisites

- Node.js 18+ installed
- Cloudflare account with Workers AI enabled
- Wrangler CLI installed (`npm install -g wrangler`)

### Local Development

1. **Clone the repository**

```bash
git clone https://github.com/yourusername/cf_ai_api-generator.git
cd cf_ai_api-generator
```

2. **Install dependencies**

```bash
cd agents-starter
npm install
```

3. **Run development server**

```bash
npm run dev
```

4. **Access the application**

Open your browser to `http://localhost:8787`

### Deployment

1. **Login to Cloudflare**

```bash
wrangler login
```

2. **Deploy to Cloudflare**

```bash
wrangler deploy
```

## Usage

### Creating an API Endpoint

1. Open the web interface
2. Enter a natural language description:
   ```
   Create a GET endpoint at /api/users that returns a list of 5 users. 
   Each user should have an id, name, and email.
   ```
3. Click "Generate API"
4. Copy the generated endpoint URL and test with curl:
   ```bash
   curl https://your-worker.workers.dev/api/users
   ```

### Example Prompts

- `"Create a GET endpoint at /api/products that returns 10 products with id, name, price, and stock"`
- `"POST endpoint for /api/orders accepting orderId, customerId, and items array"`
- `"GET /api/weather returning temperature, humidity, condition, and forecast"`

## Project Structure

```
cf_ai_api-generator/
├── agents-starter/
│   ├── src/
│   │   ├── server.ts          # Main Worker logic
│   │   ├── api-router.ts      # Durable Object for endpoint storage
│   │   └── agent.ts           # Example Agent class
│   ├── public/
│   │   └── index.html         # Frontend interface
│   └── wrangler.jsonc         # Cloudflare configuration
├── PROMPTS.md                 # AI assistant prompts used
├── README.md                  # This file
└── .gitignore
```

## Technical Details

### Durable Object Storage Schema

Endpoints are stored with the key format `{METHOD}:{PATH}`, enabling:
- O(1) lookups for serving requests
- Same path with different methods (GET /api/users vs POST /api/users)
- Simple iteration for listing all endpoints

### LLM Prompt Engineering

The system uses a structured prompt that:
- Constrains output to valid JSON only
- Provides clear rules for data type inference
- Specifies naming conventions (snake_case)
- Handles edge cases (markdown code blocks)

### Error Handling

- Pre-validation catches malformed requests before AI invocation
- Post-validation ensures parseable JSON before storage
- CORS headers enable frontend-to-Worker communication
- Graceful error messages for all failure modes

## Limitations

- Generated APIs are mock/static responses (no business logic)
- Each Durable Object namespace has storage limits
- LLM may occasionally generate invalid JSON (retry recommended)
- Path extraction requires specific format in description

## Future Enhancements

- Support for PUT, PATCH, DELETE methods
- Query parameter handling
- Request body validation for POST endpoints
- API versioning support
- Export OpenAPI/Swagger documentation
- Endpoint editing and deletion UI
