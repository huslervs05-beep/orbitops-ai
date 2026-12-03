import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .schemas import (
    LeadPayload,
    LeadScoreResponse,
    LeadCategoryResponse,
    DuplicateRequest,
    DuplicateResponse,
    FollowUpGenerateRequest,
    FollowUpGenerateResponse,
    FollowUpRecommendResponse,
    QueryClassifyRequest,
    QueryClassifyResponse,
    QueryResponseRequest,
    QueryResponseDraft,
    MetricsPayload,
    ReportSummaryResponse,
    BusinessInsightsResponse,
)
from .gemini_client import is_gemini_configured, get_gemini_model
from . import services

load_dotenv()

app = FastAPI(
    title="OrbitOps AI Intelligence Service",
    version="1.0.0",
    description="FastAPI + Gemini structured AI microservice for OrbitOps AI",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    configured = is_gemini_configured()
    return {
        "status": "ok",
        "geminiConfigured": configured,
        "model": get_gemini_model() if configured else "demo-fallback-heuristic",
        "mode": "live-gemini" if configured else "demo-fallback",
    }


@app.post("/ai/score-lead", response_model=LeadScoreResponse)
def score_lead(payload: LeadPayload):
    return services.score_lead(payload)


@app.post("/ai/categorize-lead", response_model=LeadCategoryResponse)
def categorize_lead(payload: LeadPayload):
    return services.categorize_lead(payload)


@app.post("/ai/detect-duplicates", response_model=DuplicateResponse)
def detect_duplicates(payload: DuplicateRequest):
    return services.detect_duplicates(payload)


@app.post("/ai/generate-followup", response_model=FollowUpGenerateResponse)
def generate_followup(payload: FollowUpGenerateRequest):
    return services.generate_followup(payload)


@app.post("/ai/recommend-followup", response_model=FollowUpRecommendResponse)
def recommend_followup(payload: LeadPayload):
    return services.recommend_followup(payload)


@app.post("/ai/classify-query", response_model=QueryClassifyResponse)
def classify_query(payload: QueryClassifyRequest):
    return services.classify_query(payload)


@app.post("/ai/generate-response", response_model=QueryResponseDraft)
def generate_response(payload: QueryResponseRequest):
    return services.generate_query_response(payload)


@app.post("/ai/summarize-report", response_model=ReportSummaryResponse)
def summarize_report(payload: MetricsPayload):
    return services.summarize_report(payload)


@app.post("/ai/generate-insights", response_model=BusinessInsightsResponse)
def generate_insights(payload: MetricsPayload):
    return services.generate_insights(payload)


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("AI_PORT", "8000"))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=False)
