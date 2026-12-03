import re
from typing import List, Dict
from pydantic import BaseModel, Field
from .schemas import (
    LeadPayload,
    LeadScoreResponse,
    LeadCategoryResponse,
    DuplicateRequest,
    DuplicateResponse,
    DuplicateMatch,
    FollowUpGenerateRequest,
    FollowUpGenerateResponse,
    FollowUpRecommendResponse,
    QueryClassifyRequest,
    QueryClassifyResponse,
    QueryResponseRequest,
    QueryResponseDraft,
    MetricsPayload,
    ReportSummaryResponse,
    InsightRecommendation,
    BusinessInsightsResponse,
)
from .gemini_client import (
    call_gemini_structured,
    get_gemini_model,
    FALLBACK_NOTICE,
)


# Internal Gemini output models (without mode/isFallback fields which server controls)
class _GeminiLeadScore(BaseModel):
    score: int = Field(ge=0, le=100)
    priority: str
    rationale: str
    nextSteps: List[str]


class _GeminiLeadCategory(BaseModel):
    category: str
    industryFit: str
    tags: List[str]
    summary: str


class _GeminiFollowUpGen(BaseModel):
    subject: str
    messageDraft: str
    tone: str
    rationale: str
    recommendedDaysFromNow: int


class _GeminiFollowUpRec(BaseModel):
    recommendedDaysFromNow: int
    priority: str
    channel: str
    suggestedTask: str
    rationale: str


class _GeminiQueryClassify(BaseModel):
    category: str
    priority: str
    urgencyScore: int = Field(ge=0, le=100)
    sentiment: str
    nextAction: str
    rationale: str


class _GeminiQueryResp(BaseModel):
    responseDraft: str
    nextAction: str
    tone: str


class _GeminiReportSummary(BaseModel):
    executiveSummary: str
    highlights: List[str]
    risks: List[str]


class _GeminiInsights(BaseModel):
    headline: str
    summary: str
    trends: List[str]
    operationalIssues: List[str]
    missedOpportunities: List[str]
    recommendations: List[InsightRecommendation]


SYSTEM_PROMPT = (
    "You are OrbitOps AI, an enterprise business operations analyst. "
    "Analyze only the factual business data provided. Never fabricate metrics, counts, or entities. "
    "Return concise, actionable, structured JSON matching the requested schema."
)


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def score_lead(payload: LeadPayload) -> LeadScoreResponse:
    prompt = f"Score this B2B lead (0-100) and assign priority (HIGH, MEDIUM, LOW):\n{payload.model_dump_json()}"
    ai = call_gemini_structured(prompt, _GeminiLeadScore, SYSTEM_PROMPT)
    if ai:
        pr = ai.priority.upper() if ai.priority.upper() in {"HIGH", "MEDIUM", "LOW"} else "MEDIUM"
        return LeadScoreResponse(
            score=max(0, min(100, ai.score)),
            priority=pr,  # type: ignore
            rationale=ai.rationale,
            nextSteps=ai.nextSteps[:4],
            modelUsed=get_gemini_model(),
            mode="live-gemini",
            isFallback=False,
        )

    # Deterministic fallback scoring based strictly on provided lead attributes
    score = 40
    reasons = []
    if (payload.dealValue or 0) >= 200000:
        score += 25
        reasons.append(f"high deal value (${payload.dealValue:,.0f})")
    elif (payload.dealValue or 0) >= 50000:
        score += 15
        reasons.append(f"mid-market deal value (${payload.dealValue:,.0f})")
    if payload.email and "@" in payload.email:
        score += 10
        reasons.append("verified email contact")
    if payload.phone:
        score += 5
    if (payload.source or "").lower() in {"inbound api", "direct referral", "referral"}:
        score += 12
        reasons.append(f"high-intent source ({payload.source})")
    if len((payload.notes or "").strip()) > 30:
        score += 8
        reasons.append("rich qualification notes")
    status_boost = {"QUALIFIED": 10, "INTERESTED": 6, "CONVERTED": 12, "LOST": -25}.get(
        (payload.status or "NEW").upper(), 0
    )
    score = max(10, min(98, score + status_boost))
    priority = "HIGH" if score >= 80 else ("MEDIUM" if score >= 55 else "LOW")
    return LeadScoreResponse(
        score=score,
        priority=priority,  # type: ignore
        rationale="Heuristic evaluation based on " + (", ".join(reasons) if reasons else "baseline profile completeness") + ".",
        nextSteps=[
            f"Review {payload.company} discovery notes and confirm decision maker",
            "Schedule personalized follow-up task and route draft through Approval Queue",
        ],
        modelUsed="demo-fallback-heuristic",
        mode="demo-fallback",
        isFallback=True,
        notice=FALLBACK_NOTICE,
    )


def categorize_lead(payload: LeadPayload) -> LeadCategoryResponse:
    prompt = f"Categorize this lead into a business segment, industry fit, tags, and 1-sentence summary:\n{payload.model_dump_json()}"
    ai = call_gemini_structured(prompt, _GeminiLeadCategory, SYSTEM_PROMPT)
    if ai:
        return LeadCategoryResponse(
            category=ai.category,
            industryFit=ai.industryFit,
            tags=ai.tags[:5],
            summary=ai.summary,
            modelUsed=get_gemini_model(),
            mode="live-gemini",
            isFallback=False,
        )

    ind = (payload.industry or "Technology").strip()
    tier = "Enterprise" if (payload.dealValue or 0) >= 150000 else ("Growth" if (payload.dealValue or 0) >= 40000 else "SMB")
    return LeadCategoryResponse(
        category=f"{tier} {ind}",
        industryFit=f"Strong fit for {ind} operational automation",
        tags=[tier, ind, payload.source or "Manual"],
        summary=f"{payload.company} ({payload.name}) is a {tier.lower()} {ind} prospect sourced via {payload.source or 'Manual'}.",
        modelUsed="demo-fallback-heuristic",
        mode="demo-fallback",
        isFallback=True,
        notice=FALLBACK_NOTICE,
    )


def detect_duplicates(payload: DuplicateRequest) -> DuplicateResponse:
    matches: List[DuplicateMatch] = []
    for cand in payload.candidates:
        c_email = (cand.email or "").strip().lower()
        c_comp = _norm(cand.company or "")
        c_phone = re.sub(r"\D", "", cand.phone or "")
        for ex in payload.existing:
            if c_email and ex.email and c_email == ex.email.strip().lower():
                matches.append(DuplicateMatch(
                    rowIndex=cand.rowIndex,
                    matchedLeadId=ex.id,
                    matchedLeadCode=ex.code,
                    matchedCompany=ex.company,
                    reason=f"Exact email match ({c_email})",
                    confidence=0.99,
                ))
                break
            if c_phone and len(c_phone) >= 7 and ex.phone and re.sub(r"\D", "", ex.phone) == c_phone:
                matches.append(DuplicateMatch(
                    rowIndex=cand.rowIndex,
                    matchedLeadId=ex.id,
                    matchedLeadCode=ex.code,
                    matchedCompany=ex.company,
                    reason="Exact phone match",
                    confidence=0.95,
                ))
                break
            if c_comp and len(c_comp) >= 4 and _norm(ex.company) == c_comp:
                matches.append(DuplicateMatch(
                    rowIndex=cand.rowIndex,
                    matchedLeadId=ex.id,
                    matchedLeadCode=ex.code,
                    matchedCompany=ex.company,
                    reason=f"Normalized company name match ({ex.company})",
                    confidence=0.88,
                ))
                break

    return DuplicateResponse(
        matches=matches,
        modelUsed="deterministic-entity-matcher",
        mode="demo-fallback",
        isFallback=False,
        notice=None,
    )


def generate_followup(payload: FollowUpGenerateRequest) -> FollowUpGenerateResponse:
    prompt = (
        f"Draft a concise, personalized {payload.channel} follow-up message for this lead. "
        f"Remember this draft will enter human Approval Queue before sending.\n{payload.model_dump_json()}"
    )
    ai = call_gemini_structured(prompt, _GeminiFollowUpGen, SYSTEM_PROMPT)
    if ai:
        return FollowUpGenerateResponse(
            subject=ai.subject,
            messageDraft=ai.messageDraft,
            channel=payload.channel or "Email",
            tone=ai.tone,
            rationale=ai.rationale,
            recommendedDaysFromNow=max(1, min(30, ai.recommendedDaysFromNow)),
            modelUsed=get_gemini_model(),
            mode="live-gemini",
            isFallback=False,
        )

    lead = payload.lead
    first_name = (lead.name or "there").split()[0]
    task_ctx = payload.taskTitle or "our next operational step"
    hist_note = f" Following up on {payload.history[0]}." if payload.history else ""
    draft = (
        f"Hi {first_name},\n\n"
        f"I wanted to check in regarding {lead.company} and {task_ctx}.{hist_note} "
        f"Based on your goals in {lead.industry or 'your operations'}, we have prepared the next steps to keep momentum moving.\n\n"
        f"Would Thursday or Friday work for a quick 15-minute alignment?\n\n"
        f"Best regards,\nOrbitOps Operations Team"
    )
    return FollowUpGenerateResponse(
        subject=f"Next steps for {lead.company} — OrbitOps AI",
        messageDraft=draft,
        channel=payload.channel or "Email",
        tone="Professional & Concise",
        rationale=f"Personalized from {lead.company} profile ({lead.status}) and task context; queued for human approval.",
        recommendedDaysFromNow=2 if (lead.status or "").upper() in {"QUALIFIED", "INTERESTED"} else 4,
        modelUsed="demo-fallback-template",
        mode="demo-fallback",
        isFallback=True,
        notice=FALLBACK_NOTICE,
    )


def recommend_followup(payload: LeadPayload) -> FollowUpRecommendResponse:
    prompt = f"Recommend the ideal next follow-up date (days from now), channel, priority, and task for:\n{payload.model_dump_json()}"
    ai = call_gemini_structured(prompt, _GeminiFollowUpRec, SYSTEM_PROMPT)
    if ai:
        pr = ai.priority.upper() if ai.priority.upper() in {"HIGH", "MEDIUM", "LOW"} else "MEDIUM"
        return FollowUpRecommendResponse(
            recommendedDaysFromNow=max(1, min(30, ai.recommendedDaysFromNow)),
            priority=pr,  # type: ignore
            channel=ai.channel,
            suggestedTask=ai.suggestedTask,
            rationale=ai.rationale,
            modelUsed=get_gemini_model(),
            mode="live-gemini",
            isFallback=False,
        )

    st = (payload.status or "NEW").upper()
    days = 1 if st in {"QUALIFIED", "INTERESTED"} else (2 if st == "NEW" else 5)
    pr = "HIGH" if st in {"QUALIFIED", "INTERESTED"} or (payload.dealValue or 0) >= 150000 else "MEDIUM"
    return FollowUpRecommendResponse(
        recommendedDaysFromNow=days,
        priority=pr,  # type: ignore
        channel="Call" if pr == "HIGH" else "Email",
        suggestedTask=f"Follow up with {payload.name} at {payload.company} on {st.lower()} pipeline progression",
        rationale=f"Status is {st}; {days}-day cadence minimizes response decay.",
        modelUsed="demo-fallback-heuristic",
        mode="demo-fallback",
        isFallback=True,
        notice=FALLBACK_NOTICE,
    )


def classify_query(payload: QueryClassifyRequest) -> QueryClassifyResponse:
    prompt = (
        "Classify this customer query into one category "
        "(PAYMENT, ORDER, DELIVERY, PRODUCT, TECHNICAL, ACCOUNT, REFUND, GENERAL), "
        "priority (HIGH, MEDIUM, LOW), urgencyScore (0-100), sentiment, and nextAction:\n"
        f"{payload.model_dump_json()}"
    )
    ai = call_gemini_structured(prompt, _GeminiQueryClassify, SYSTEM_PROMPT)
    valid_cats = {"PAYMENT", "ORDER", "DELIVERY", "PRODUCT", "TECHNICAL", "ACCOUNT", "REFUND", "GENERAL"}
    if ai:
        cat = ai.category.upper() if ai.category.upper() in valid_cats else "GENERAL"
        pr = ai.priority.upper() if ai.priority.upper() in {"HIGH", "MEDIUM", "LOW"} else "MEDIUM"
        return QueryClassifyResponse(
            category=cat,  # type: ignore
            priority=pr,  # type: ignore
            urgencyScore=max(0, min(100, ai.urgencyScore)),
            sentiment=ai.sentiment,
            nextAction=ai.nextAction,
            rationale=ai.rationale,
            modelUsed=get_gemini_model(),
            mode="live-gemini",
            isFallback=False,
        )

    text = f"{payload.subject} {payload.message}".lower()
    cat = "GENERAL"
    if any(w in text for w in ["refund", "chargeback", "cancel"]):
        cat = "REFUND"
    elif any(w in text for w in ["payment", "invoice", "billing", "card", "charge", "stripe"]):
        cat = "PAYMENT"
    elif any(w in text for w in ["deliver", "shipping", "shipment", "tracking", "arrived"]):
        cat = "DELIVERY"
    elif any(w in text for w in ["order", "purchase", "po number"]):
        cat = "ORDER"
    elif any(w in text for w in ["api", "webhook", "bug", "error", "kms", "encrypt", "sdk", "timeout", "429"]):
        cat = "TECHNICAL"
    elif any(w in text for w in ["login", "password", "account", "retention", "permission", "sso"]):
        cat = "ACCOUNT"
    elif any(w in text for w in ["feature", "product", "pricing", "plan"]):
        cat = "PRODUCT"

    urgent_words = ["urgent", "asap", "immediately", "broken", "down", "blocked", "critical", "failed", "429", "audit"]
    hits = sum(1 for w in urgent_words if w in text)
    urgency = min(96, 42 + hits * 18 + (15 if cat in {"PAYMENT", "REFUND", "TECHNICAL"} else 0))
    priority = "HIGH" if urgency >= 75 else ("MEDIUM" if urgency >= 45 else "LOW")
    sentiment = "Urgent" if urgency >= 80 else ("Concerned" if urgency >= 55 else "Neutral")
    return QueryClassifyResponse(
        category=cat,  # type: ignore
        priority=priority,  # type: ignore
        urgencyScore=urgency,
        sentiment=sentiment,
        nextAction=f"Assign to {cat.title()} specialist and prepare response draft for Approval Queue.",
        rationale=f"Keyword & urgency heuristic matched {cat} signals (urgency {urgency}/100).",
        modelUsed="demo-fallback-heuristic",
        mode="demo-fallback",
        isFallback=True,
        notice=FALLBACK_NOTICE,
    )


def generate_query_response(payload: QueryResponseRequest) -> QueryResponseDraft:
    prompt = (
        "Draft an empathetic, accurate, ready-to-review customer support reply (to be reviewed in Approval Queue before sending) "
        f"and recommend nextAction:\n{payload.model_dump_json()}"
    )
    ai = call_gemini_structured(prompt, _GeminiQueryResp, SYSTEM_PROMPT)
    if ai:
        return QueryResponseDraft(
            responseDraft=ai.responseDraft,
            nextAction=ai.nextAction,
            tone=ai.tone,
            modelUsed=get_gemini_model(),
            mode="live-gemini",
            isFallback=False,
        )

    first_name = (payload.customerName or "Customer").split()[0]
    draft = (
        f"Hi {first_name},\n\n"
        f"Thank you for reaching out regarding \"{payload.subject}\". "
        f"Our {payload.category.lower()} operations team has reviewed your request and prioritized it under {payload.priority} SLA tracking.\n\n"
        f"We are verifying the account telemetry now and will follow up with complete confirmation shortly.\n\n"
        f"Best regards,\nOrbitOps AI Support Operations"
    )
    return QueryResponseDraft(
        responseDraft=draft,
        nextAction=f"Verify {payload.category.lower()} details and approve response in Approval Queue before dispatching.",
        tone="Empathetic & Structured",
        modelUsed="demo-fallback-template",
        mode="demo-fallback",
        isFallback=True,
        notice=FALLBACK_NOTICE,
    )


def summarize_report(payload: MetricsPayload) -> ReportSummaryResponse:
    prompt = (
        "Summarize these exact database metrics into an executiveSummary, 3 highlights, and up to 3 operational risks. "
        "Do NOT invent any numbers not present in the JSON:\n"
        f"{payload.model_dump_json()}"
    )
    ai = call_gemini_structured(prompt, _GeminiReportSummary, SYSTEM_PROMPT)
    if ai:
        return ReportSummaryResponse(
            executiveSummary=ai.executiveSummary,
            highlights=ai.highlights[:4],
            risks=ai.risks[:4],
            modelUsed=get_gemini_model(),
            mode="live-gemini",
            isFallback=False,
        )

    m = payload.metrics
    total_leads = m.get("totalLeads", 0)
    conv_rate = m.get("conversionRate", 0)
    overdue = m.get("overdueFollowUps", 0)
    high_q = m.get("highPriorityQueries", 0)
    pending_ap = m.get("pendingApprovals", 0)
    return ReportSummaryResponse(
        executiveSummary=(
            f"For the {payload.period} window, OrbitOps tracked {total_leads} total leads "
            f"with a {conv_rate}% conversion rate, {overdue} overdue follow-ups, "
            f"{high_q} high-priority queries, and {pending_ap} approvals awaiting sign-off."
        ),
        highlights=[
            f"Conversion rate stands at {conv_rate}% across {total_leads} tracked leads.",
            f"Resolved queries: {m.get('resolvedQueries', 0)} of {m.get('totalQueries', 0)}.",
            f"Completed follow-ups: {m.get('completedFollowUps', 0)} tasks executed.",
        ],
        risks=[
            f"{overdue} overdue follow-up tasks need immediate attention." if overdue > 0 else "Zero overdue follow-ups.",
            f"{pending_ap} AI-drafted actions are blocked in Approval Queue." if pending_ap > 0 else "Approval Queue is clear.",
            f"{high_q} high-priority customer queries remain active." if high_q > 0 else "No unresolved high-priority queries.",
        ],
        modelUsed="demo-fallback-heuristic",
        mode="demo-fallback",
        isFallback=True,
        notice=FALLBACK_NOTICE,
    )


def generate_insights(payload: MetricsPayload) -> BusinessInsightsResponse:
    prompt = (
        "Analyze these real database operations metrics and return trends, operationalIssues, missedOpportunities, "
        "and actionable recommendations (each with title, impact, actionType). Cite only the provided numbers:\n"
        f"{payload.model_dump_json()}"
    )
    ai = call_gemini_structured(prompt, _GeminiInsights, SYSTEM_PROMPT)
    if ai:
        return BusinessInsightsResponse(
            headline=ai.headline,
            summary=ai.summary,
            trends=ai.trends[:4],
            operationalIssues=ai.operationalIssues[:4],
            missedOpportunities=ai.missedOpportunities[:4],
            recommendations=ai.recommendations[:4],
            modelUsed=get_gemini_model(),
            mode="live-gemini",
            isFallback=False,
        )

    m = payload.metrics
    total = m.get("totalLeads", 0)
    qualified = m.get("qualifiedLeads", 0)
    converted = m.get("convertedLeads", 0)
    conv_rate = m.get("conversionRate", 0)
    overdue = m.get("overdueFollowUps", 0)
    pending_ap = m.get("pendingApprovals", 0)
    high_q = m.get("highPriorityQueries", 0)

    recs = []
    if overdue > 0:
        recs.append({
            "title": f"Clear {overdue} Overdue Follow-up(s)",
            "impact": "Prevents pipeline decay on active accounts",
            "actionType": "FOLLOW_UP",
        })
    if pending_ap > 0:
        recs.append({
            "title": f"Review {pending_ap} Pending Approval(s)",
            "impact": "Unblocks queued AI outreach & query replies",
            "actionType": "APPROVAL",
        })
    if high_q > 0:
        recs.append({
            "title": f"Resolve {high_q} High-Priority Customer Query(s)",
            "impact": "Reduces churn and SLA breach exposure",
            "actionType": "QUERY",
        })
    if not recs:
        recs.append({
            "title": "Expand Top-of-Funnel Lead Ingestion",
            "impact": "Current queues are healthy; ready for new CSV/API batches",
            "actionType": "LEAD",
        })

    return BusinessInsightsResponse(
        headline="Live Pipeline & Operations Telemetry Analysis",
        summary=(
            f"Database telemetry shows {total} leads ({qualified} qualified, {converted} converted; "
            f"{conv_rate}% conversion rate) with {overdue} overdue follow-ups and {pending_ap} pending approvals."
        ),
        trends=[
            f"Lead conversion currently at {conv_rate}% ({converted}/{total}).",
            f"Active qualified pipeline holds {qualified} opportunities ready for follow-up.",
        ],
        operationalIssues=[
            f"{overdue} follow-up(s) have passed their scheduled due date." if overdue else "Follow-up cadence is on schedule.",
            f"{high_q} high-priority support queries require operator triage." if high_q else "High-priority query queue is under control.",
        ],
        missedOpportunities=[
            f"{pending_ap} AI-prepared action(s) are waiting in the Approval Queue." if pending_ap else "No approved actions stalled in queue.",
        ],
        recommendations=recs,
        modelUsed="demo-fallback-heuristic",
        mode="demo-fallback",
        isFallback=True,
        notice=FALLBACK_NOTICE,
    )
