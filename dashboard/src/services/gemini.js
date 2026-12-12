const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export async function getGeminiExplanation(payload) {
  const response = await fetch(`${API_BASE_URL}/api/ai-explanation`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("The backend returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(
      result?.detail || `Gemini request failed (${response.status}).`
    );
  }

  return result;
}