import os
import json
from typing import Any

from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from google import genai
from google.genai import types
from starlette.concurrency import run_in_threadpool

load_dotenv()

router = APIRouter(prefix="/api", tags=["Gemini AI"])

API_KEY = os.getenv("GEMINI_API_KEY")
MODEL_NAME = "gemini-flash-latest"

client = genai.Client(api_key=API_KEY) if API_KEY else None


class ComputerMetrics(BaseModel):
    computer_id: str = Field(default="Unknown PC", max_length=100)
    computer_name: str = Field(default="Computer", max_length=150)

    cpu_usage: float = Field(default=0, ge=0, le=100)
    ram_usage: float = Field(default=0, ge=0, le=100)
    disk_usage: float = Field(default=0, ge=0, le=100)

    health_score: float = Field(default=100, ge=0, le=100)
    risk_level: str = Field(default="UNKNOWN", max_length=30)
    status: str = Field(default="UNKNOWN", max_length=30)

    uptime: str = Field(default="Unknown", max_length=100)
    network_activity: str = Field(default="Unknown", max_length=100)
    installed_software: list[str] = Field(default_factory=list, max_length=30)

    existing_prediction: str = Field(default="", max_length=1000)
    existing_recommendation: str = Field(default="", max_length=1000)


class GeminiExplanationResponse(BaseModel):
    success: bool
    provider: str
    computer_name: str
    explanation: str
    possible_causes: list[str]
    recommended_actions: list[str]
    prevention_tips: list[str]
    warning: str | None = None


def generate_gemini_explanation(metrics: dict[str, Any]) -> str:
    """Call Gemini synchronously; the endpoint runs this in a thread pool."""

    if client is None:
        raise RuntimeError("GEMINI_API_KEY is not configured.")

    prompt = f"""
You are the technical assistant for SmartLab AI, a computer laboratory
monitoring system.

Analyze the supplied computer metrics and explain them clearly to a college
laboratory administrator.

IMPORTANT RULES:
- Treat the supplied measurements and existing risk classification as data.
- Do not change, recalculate, or override the existing risk classification.
- Do not claim that a failure is certain unless the supplied data proves it.
- Distinguish observed facts from possible causes.
- Do not invent measurements, hardware, sensors, or diagnostic results.
- Give practical actions that a lab technician can perform.
- If data is missing, explicitly say it is unavailable.
- Use simple, professional language.
- Return valid JSON only, with exactly these keys:
  "explanation": a concise paragraph,
  "possible_causes": an array of 2 to 4 strings,
  "recommended_actions": an array of 3 to 5 strings,
  "prevention_tips": an array of 2 to 4 strings.

COMPUTER DATA:
{json.dumps(metrics, indent=2)}
"""

    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=prompt,
        config=types.GenerateContentConfig(
            temperature=0.2,
            response_mime_type="application/json",
        ),
    )

    if not response.text:
        raise RuntimeError("Gemini returned an empty response.")

    return response.text


@router.post(
    "/ai-explanation",
    response_model=GeminiExplanationResponse,
)
async def get_ai_explanation(data: ComputerMetrics):
    if client is None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Gemini is not configured. Add GEMINI_API_KEY "
                "to the server .env file and restart the backend."
            ),
        )

    metrics = data.model_dump()

    try:
        raw_response = await run_in_threadpool(
            generate_gemini_explanation,
            metrics,
        )

        result = json.loads(raw_response)

        required_keys = [
            "explanation",
            "possible_causes",
            "recommended_actions",
            "prevention_tips",
        ]

        for key in required_keys:
            if key not in result:
                raise ValueError(f"Gemini response is missing: {key}")

        return GeminiExplanationResponse(
            success=True,
            provider="Gemini",
            computer_name=data.computer_name,
            explanation=str(result["explanation"]),
            possible_causes=[
                str(item) for item in result["possible_causes"]
            ][:4],
            recommended_actions=[
                str(item) for item in result["recommended_actions"]
            ][:5],
            prevention_tips=[
                str(item) for item in result["prevention_tips"]
            ][:4],
        )

    except HTTPException:
        raise

    except Exception as exc:
        import traceback
        
        print("\n========== GEMINI EXPLANATION ERROR ==========")
        traceback.print_exc()
        print("Error type:", type(exc).__name__)
        print("Error message:", str(exc))
        print("==============================================\n")
        
        raise HTTPException(
            status_code=502,
            detail=f"Gemini processing failed: {type(exc).__name__}: {str(exc)}",
        ) from exc