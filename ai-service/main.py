from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="EduSphere Learning Analytics")

class Learner(BaseModel):
    email: str
    completed: int = Field(ge=0)
    best_score: int | None = Field(default=None, ge=0, le=100)
    days_enrolled: int = Field(ge=0)

class Payload(BaseModel):
    total_lessons: int = Field(ge=0)
    learners: list[Learner]

@app.get("/health")
def health():
    return {"ok": True}

@app.post("/analytics")
def analytics(p: Payload):
    # Transparent rules: at risk if (7+ days and <50% done) or best score under 50
    out, risk = [], []
    for l in p.learners:
        pct = round(100 * l.completed / p.total_lessons) if p.total_lessons else 0
        reasons = []
        if l.days_enrolled >= 7 and pct < 50:
            reasons.append("Less than 50% complete after a week")
        if l.best_score is not None and l.best_score < 50:
            reasons.append("Best quiz score is below 50")
        out.append({"email": l.email, "completion_pct": pct, "at_risk": bool(reasons), "reasons": reasons})
        if reasons:
            risk.append(l.email)
    n = len(out)
    return {"learners": n, "avg_completion_pct": round(sum(o["completion_pct"] for o in out) / n) if n else 0,
            "at_risk": risk, "detail": out}

from utilities import router
app.include_router(router)
