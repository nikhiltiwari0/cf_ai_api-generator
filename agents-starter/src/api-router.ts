import { DurableObject } from "cloudflare:workers";

export class ApiRouter extends DurableObject {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (path === "/store-endpoint" && method === "POST") {
      return this.storeEndpoint(request);
    }

    if (path === "/list-endpoints" && method === "GET") {
      return this.listEndpoints();
    }

    return this.serveEndpoint(method, path);
  }

  private async storeEndpoint(request: Request): Promise<Response> {
    try {
      const body = await request.json() as {
        method: string;
        path: string;
        response: unknown;
      };

      const { method, path, response } = body;

      if (!method || !path || !response) {
        return Response.json(
          { error: "Missing required fields: method, path, response" },
          { status: 400 }
        );
      }

      const key = `${method.toUpperCase()}:${path}`;
      await this.ctx.storage.put(key, response);

      return Response.json({
        success: true,
        endpoint: { method, path },
      });
    } catch (error) {
      return Response.json(
        { error: "Invalid request body" },
        { status: 400 }
      );
    }
  }

  private async listEndpoints(): Promise<Response> {
    const endpoints = await this.ctx.storage.list();
    const list = Array.from(endpoints.keys()).map((key) => {
      const [method, path] = (key as string).split(":");
      return { method, path };
    });

    return Response.json({ endpoints: list });
  }

  private async serveEndpoint(method: string, path: string): Promise<Response> {
    const key = `${method.toUpperCase()}:${path}`;
    const response = await this.ctx.storage.get(key);

    if (!response) {
      return Response.json(
        { error: "Endpoint not found" },
        { status: 404 }
      );
    }

    return Response.json(response, {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }
}
