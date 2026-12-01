import csv
import io
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix='/utilities')
class Quiz(BaseModel):
    correct: list[int] = Field(min_length=1, max_length=1000)
    answers: list[int]
@router.post('/grade')
def grade(p: Quiz):
    if len(p.correct) != len(p.answers) or any(x < 0 for x in p.correct + p.answers):
        raise HTTPException(422, 'Invalid answers')
    count = sum(a == b for a,b in zip(p.correct,p.answers))
    return {'correct':count,'total':len(p.correct),'score_pct':round(100*count/len(p.correct))}
class Criterion(BaseModel):
    earned: float = Field(ge=0, allow_inf_nan=False)
    maximum: float = Field(gt=0, allow_inf_nan=False)
class Rubric(BaseModel):
    criteria: list[Criterion] = Field(min_length=1,max_length=100)
@router.post('/rubric')
def rubric(p: Rubric):
    if any(c.earned > c.maximum for c in p.criteria):
        raise HTTPException(422,'Score exceeds maximum')
    return {'score_pct':round(100*sum(c.earned for c in p.criteria)/sum(c.maximum for c in p.criteria),2)}
class Import(BaseModel):
    content: str = Field(max_length=100000)
@router.post('/csv-preview')
def preview(p: Import):
    reader = csv.DictReader(io.StringIO(p.content))
    if reader.fieldnames != ['title','description']:
        raise HTTPException(422,'Expected title,description headers')
    rows = list(reader)
    if any(None in r or not r.get('title','') or not r.get('description','') for r in rows):
        raise HTTPException(422,'Invalid row')
    return {'count':len(rows),'rows':rows}
