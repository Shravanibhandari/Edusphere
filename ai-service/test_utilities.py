from fastapi.testclient import TestClient
from main import app
c=TestClient(app)
def test_grade():
    assert c.post('/utilities/grade',json={'correct':[1,2],'answers':[1,0]}).json()['score_pct']==50
    assert c.post('/utilities/grade',json={'correct':[1],'answers':[]}).status_code==422
def test_rubric():
    assert c.post('/utilities/rubric',json={'criteria':[{'earned':3,'maximum':4}]}).json()['score_pct']==75
    assert c.post('/utilities/rubric',json={'criteria':[{'earned':5,'maximum':4}]}).status_code==422
def test_csv():
    assert c.post('/utilities/csv-preview',json={'content':'title,description\nPython,Basics'}).json()['count']==1
    assert c.post('/utilities/csv-preview',json={'content':'bad\nvalue'}).status_code==422
