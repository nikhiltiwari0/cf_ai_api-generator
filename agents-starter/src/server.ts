import { ApiRouter } from "./api-router";

export { ApiRouter };

interface GenerateRequest {
  description: string;
}

function extractMethodAndPath(description: string): { method: string; path: string } | null {
  const getMatch = description.match(/GET\s+(?:endpoint\s+(?:at\s+)?)?(\/[\w\/\-]+)/i);
  if (getMatch) return { method: "GET", path: getMatch[1] };

  const postMatch = description.match(/POST\s+(?:endpoint\s+(?:at\s+)?)?(\/[\w\/\-]+)/i);
  if (postMatch) return { method: "POST", path: postMatch[1] };

  const pathMatch = description.match(/(?:endpoint\s+(?:at\s+)?)?(\/[\w\/\-]+)/i);
  if (pathMatch) return { method: "GET", path: pathMatch[1] };

  return null;
}

async function generateApiResponse(ai: Ai, description: string): Promise<unknown> {
  const prompt = `You are an API response generator. Convert natural language API descriptions into valid JSON response bodies.

Rules:
1. Output ONLY valid JSON - no markdown, no explanations, no code blocks
2. Infer reasonable data types from the description
3. Generate realistic sample data when quantities are specified
4. For arrays, generate the exact number of items requested
5. Use snake_case for JSON keys unless specified otherwise

User Request: ${description}

JSON Response:`;

  const response = await ai.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
    messages: [{ role: "user", content: prompt }],
    max_tokens: 2048,
  }) as any;

  console.log("Raw AI response:", JSON.stringify(response));

  if (response.response && typeof response.response === "object") {
    return response.response;
  }
  
  let jsonText: string;
  if (typeof response === "string") {
    jsonText = response;
  } else if (response.response && typeof response.response === "string") {
    jsonText = response.response;
  } else if (response.result && response.result.response) {
    if (typeof response.result.response === "object") {
      return response.result.response;
    }
    jsonText = String(response.result.response);
  } else {
    throw new Error(`Unexpected AI response format: ${JSON.stringify(response)}`);
  }
  
  jsonText = String(jsonText).trim().replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");

  return JSON.parse(jsonText);
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    }

    if (url.pathname === "/generate" && request.method === "POST") {
      try {
        const body = await request.json() as GenerateRequest;
        const { description } = body;

        if (!description) {
          return Response.json(
            { error: "Description is required" },
            { 
              status: 400,
              headers: { "Access-Control-Allow-Origin": "*" }
            }
          );
        }

        const extracted = extractMethodAndPath(description);
        if (!extracted) {
          return Response.json(
            { error: "Could not extract endpoint path from description. Include a path like /api/users" },
            { 
              status: 400,
              headers: { "Access-Control-Allow-Origin": "*" }
            }
          );
        }

        const { method, path } = extracted;
        console.log(`Generating API for ${method} ${path}`);

        const jsonResponse = await generateApiResponse(env.AI, description);
        console.log("AI Response:", JSON.stringify(jsonResponse));

        const id = env.API_ROUTER.idFromName("default");
        const stub = env.API_ROUTER.get(id);

        const storeResponse = await stub.fetch("http://internal/store-endpoint", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            method,
            path,
            response: jsonResponse,
          }),
        });
        
        const storeResult = await storeResponse.json();
        console.log("Store result:", JSON.stringify(storeResult));

        const baseUrl = new URL(request.url).origin;

        return Response.json(
          {
            success: true,
            endpoint: { method, path },
            url: `${baseUrl}${path}`,
          },
          { headers: { "Access-Control-Allow-Origin": "*" } }
        );
      } catch (error) {
        console.error("Generate error:", error);
        const message = error instanceof Error ? error.message : "Unknown error";
        return Response.json(
          { error: `Failed to generate API: ${message}` },
          { 
            status: 500,
            headers: { "Access-Control-Allow-Origin": "*" }
          }
        );
      }
    }

    if (url.pathname === "/list-endpoints" && request.method === "GET") {
      const id = env.API_ROUTER.idFromName("default");
      const stub = env.API_ROUTER.get(id);
      return stub.fetch(request);
    }

    const id = env.API_ROUTER.idFromName("default");
    const stub = env.API_ROUTER.get(id);
    return stub.fetch(request);
  },
} satisfies ExportedHandler<Env>;
