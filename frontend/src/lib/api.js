export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export class ApiError extends Error {
  constructor(message, { status = 500, code = "REQUEST_ERROR", errors = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export async function apiFetch(endpoint, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new ApiError("Unable to reach the server. Please check your connection and try again.", {
      status: 0,
      code: "NETWORK_ERROR",
    });
  }

  let data = {};
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: "Unexpected server response" };
    }
  }

  if (!response.ok) {
    throw new ApiError(data.message || "Something went wrong", {
      status: response.status,
      code: data.code || "REQUEST_ERROR",
      errors: data.errors || null,
    });
  }

  return data;
}
