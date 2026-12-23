from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from api.analyzer import analyze_url
from api.detector import detect_suspicious_features
from api.scorer import calculate_risk_score
from api.redirect_handler import extract_redirect_destination

#Create our FastAPI application
app = FastAPI(
    title="BaitBuster API",
    description="Backend API for phishing URL detection",
    version="1.0.0"
)

#Define the format of the incoming URL data
class URLRequest(BaseModel):
    url: str

#Health check endpoint
@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "message": "BaitBuster API is running"
    }

#URL analysis endpoint
@app.post("/analyze")
def analyze(request: URLRequest):


    try:
        # Step 1: Extract a redirect destination, if present
        destination_url = extract_redirect_destination(request.url)

        # Step 2: Analyse the original URL
        original_analysis = analyze_url(request.url)
        original_findings = detect_suspicious_features(original_analysis)
        original_risk = calculate_risk_score(original_findings)

        # Step 3: Analyse the destination separately, if found
        destination_result = None

        if destination_url:
            destination_analysis = analyze_url(destination_url)
            destination_findings = detect_suspicious_features(
                destination_analysis
            )
            destination_risk = calculate_risk_score(destination_findings)

            destination_result = {
                "analysis": destination_analysis,
                "findings": destination_findings,
                "risk": destination_risk
            }

        # Step 4: Return both results
        return {
            "analysis": original_analysis,
            "findings": original_findings,
            "risk": original_risk,
            "destination_url": destination_url,
            "destination_result": destination_result
        }


    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )
