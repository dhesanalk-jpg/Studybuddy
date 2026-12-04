# Study Buddy (practice app)

A tiny web page that shows a random study tip. Built as a dry run of the
build → GitHub → Google Cloud Run pipeline.

## Run locally
    node server.js
Then open http://localhost:8080

## Deploy to Cloud Run
    gcloud run deploy study-buddy --source . --region asia-south1 --allow-unauthenticated
