const API = "http://127.0.0.1:8000";

export async function getComputers() {
  const response = await fetch(`${API}/api/computers`);

  if (!response.ok) {
    throw new Error("Failed to fetch computers");
  }

  return response.json();
}

export async function getLabSummary() {
  const response = await fetch(`${API}/api/lab/summary`);

  if (!response.ok) {
    throw new Error("Failed to fetch laboratory summary");
  }

  return response.json();
}

export async function getComputerDetails(computerId) {
  const response = await fetch(
    `${API}/api/computers/${computerId}`
  );

  if (!response.ok) {
    throw new Error("Failed to fetch computer details");
  }

  return response.json();
}

export async function getComputerMetrics(computerId, limit = 30) {
  const response = await fetch(
    `${API}/api/computers/${computerId}/metrics?limit=${limit}`
  );

  if (!response.ok) {
    throw new Error("Failed to fetch computer metrics");
  }

  return response.json();
}

export async function getComputerAnalysis(computerId) {
  const response = await fetch(
    `${API}/api/computers/${computerId}/analysis`
  );

  if (!response.ok) {
    throw new Error("Failed to fetch AI analysis");
  }

  return response.json();
}

const GEMINI_EXPLANATION_URL =
  `${(import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "")}/api/ai-explanation`;

export async function getGeminiExplanation(payload) {
  const response = await fetch(GEMINI_EXPLANATION_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.detail || "Unable to generate Gemini insights."
    );
  }

  return data;
}