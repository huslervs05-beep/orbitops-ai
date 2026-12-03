from pydantic import BaseModel, Field
from typing import List, Optional, Literal, Dict, Any


class LeadPayload(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    company: str
    source: Optional[str] = "Manual"
    industry: Optional[str] = "Technology"
    notes: Optional[str] = ""
    dealValue: Optional[float] = 0.0
    status: Optional[str] = "NEW"


class LeadScoreResponse(BaseModel):
    score: int = Field(ge=0, le=100)
    priority: Literal["HIGH", "MEDIUM", "LOW"]
    rationale: str
    nextSteps: List[str]
    modelUsed: str
    mode: Literal["live-gemini", "demo-fallback"]
    isFallback: bool
    notice: Optional[str] = None


class LeadCategoryResponse(BaseModel):
    category: str
    industryFit: str
    tags: List[str]
    summary: str
    modelUsed: str
    mode: Literal["live-gemini", "demo-fallback"]
    isFallback: bool
    notice: Optional[str] = None


class DuplicateCandidate(BaseModel):
    rowIndex: int
    name: Optional[str] = ""
    email: Optional[str] = ""
    phone: Optional[str] = ""
    company: Optional[str] = ""


class ExistingLeadRef(BaseModel):
    id: str
    code: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    company: str


class DuplicateRequest(BaseModel):
    candidates: List[DuplicateCandidate]
    existing: List[ExistingLeadRef]


class DuplicateMatch(BaseModel):
    rowIndex: int
    matchedLeadId: str
    matchedLeadCode: str
    matchedCompany: str
    reason: str
    confidence: float


class DuplicateResponse(BaseModel):
    matches: List[DuplicateMatch]
    modelUsed: str
    mode: Literal["live-gemini", "demo-fallback"]
    isFallback: bool
    notice: Optional[str] = None


class FollowUpGenerateRequest(BaseModel):
    lead: LeadPayload
    taskTitle: Optional[str] = None
    channel: Optional[str] = "Email"
    history: List[str] = []


class FollowUpGenerateResponse(BaseModel):
    subject: str
    messageDraft: str
    channel: str
    tone: str
    rationale: str
    recommendedDaysFromNow: int
    modelUsed: str
    mode: Literal["live-gemini", "demo-fallback"]
    isFallback: bool
    notice: Optional[str] = None


class FollowUpRecommendResponse(BaseModel):
    recommendedDaysFromNow: int
    priority: Literal["HIGH", "MEDIUM", "LOW"]
    channel: str
    suggestedTask: str
    rationale: str
    modelUsed: str
    mode: Literal["live-gemini", "demo-fallback"]
    isFallback: bool
    notice: Optional[str] = None


class QueryClassifyRequest(BaseModel):
    customerName: str
    subject: str
    message: str
    company: Optional[str] = None


class QueryClassifyResponse(BaseModel):
    category: Literal[
        "PAYMENT", "ORDER", "DELIVERY", "PRODUCT", "TECHNICAL", "ACCOUNT", "REFUND", "GENERAL"
    ]
    priority: Literal["HIGH", "MEDIUM", "LOW"]
    urgencyScore: int = Field(ge=0, le=100)
    sentiment: str
    nextAction: str
    rationale: str
    modelUsed: str
    mode: Literal["live-gemini", "demo-fallback"]
    isFallback: bool
    notice: Optional[str] = None


class QueryResponseRequest(BaseModel):
    customerName: str
    subject: str
    message: str
    category: Optional[str] = "GENERAL"
    priority: Optional[str] = "MEDIUM"
    companyContext: Optional[str] = ""


class QueryResponseDraft(BaseModel):
    responseDraft: str
    nextAction: str
    tone: str
    modelUsed: str
    mode: Literal["live-gemini", "demo-fallback"]
    isFallback: bool
    notice: Optional[str] = None


class MetricsPayload(BaseModel):
    period: Optional[str] = "overview"
    metrics: Dict[str, Any]


class ReportSummaryResponse(BaseModel):
    executiveSummary: str
    highlights: List[str]
    risks: List[str]
    modelUsed: str
    mode: Literal["live-gemini", "demo-fallback"]
    isFallback: bool
    notice: Optional[str] = None


class InsightRecommendation(BaseModel):
    title: str
    impact: str
    actionType: str


class BusinessInsightsResponse(BaseModel):
    headline: str
    summary: str
    trends: List[str]
    operationalIssues: List[str]
    missedOpportunities: List[str]
    recommendations: List[InsightRecommendation]
    modelUsed: str
    mode: Literal["live-gemini", "demo-fallback"]
    isFallback: bool
    notice: Optional[str] = None
