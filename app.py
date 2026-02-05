import json
import os
from typing import List, Union

import trafilatura
from langdetect import LangDetectException, detect
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from langchain_community.utilities import DuckDuckGoSearchAPIWrapper
from langchain_ollama import OllamaLLM
from pydantic import BaseModel, Field

class AskRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=5000)


class AskResponse(BaseModel):
    answer: str
    sources: str
    queries: List[str]


def format_results(raw_results: str) -> str:
    """Parse and structure search results with metadata extraction"""
    lines = [line.strip() for line in raw_results.split("\n") if line.strip()]
    if not lines:
        return raw_results

    normalized = []
    for idx, line in enumerate(lines, 1):
        has_time = any(
            word in line.lower()
            for word in ["ago", "hours", "days", "yesterday", "today", "2026", "2025"]
        )
        time_marker = " [RECENT]" if has_time else ""

        normalized.append(f"[{idx}] {line}{time_marker}")

    return "\n".join(normalized)

def is_english(text: str) -> bool:
    if not text:
        return False
    sample = text.strip()
    if len(sample) < 80:
        return True
    try:
        return detect(sample) == "en"
    except LangDetectException:
        return True


def search_and_scrape(query: str, search_wrapper: DuckDuckGoSearchAPIWrapper) -> str:
    """
    1. Search DDG for links with metadata.
    2. Visit top URLs and extract FULL text.
    3. Return combined content with source attribution.
    """
    print(f"🔎 Deep searching for: {query}")
    try:
        results = search_wrapper.results(query, max_results=2)
    except Exception as exc:
        print(f"Search API failed: {exc}")
        return f"Search failed for query: {query}"
    
    combined_content = ""
    source_index = 1

    for idx, res in enumerate(results, 1):
        url = res.get('link', '')
        title = res.get('title', 'Untitled')
        snippet = res.get('snippet', '')
        
        print(f"   [{idx}] Visiting: {url}")
        
        # Try to download and extract full page content
        downloaded = trafilatura.fetch_url(url)
        full_text = None
        
        if downloaded:
            full_text = trafilatura.extract(downloaded)
        
        # Use full text if substantial, otherwise fallback to snippet
        if full_text and len(full_text) > 200:
            content = full_text[:3000]  # Limit per page
            source_type = "FULL PAGE"
        else:
            content = snippet
            source_type = "SNIPPET"
        
        if not is_english(content):
            print(f"   [skip] Non-English content: {url}")
            continue

        combined_content += (
            f"\n\n=== [{source_index}] {title} ({source_type}) ===\nURL: {url}\n{content}"
        )
        source_index += 1
    
    return combined_content

def build_query_prompt(user_input: str) -> str:
    return f"""
You are a Search Query Optimization AI.
Analyze the user's question and generate 2-3 highly effective search queries.

Rules:
1) Extract core concepts, entities, and time-sensitive information
2) Include technical terms, proper nouns, and specific dates if mentioned
3) Create variations: one broad query + one specific query
4) Remove filler words ("please", "can you", "I want to know")
5) Add current year/month context if question relates to recent events
6) Output format: One query per line, no numbering, no quotes

User Question: {user_input}
Optimized Search Queries:
"""

def build_prompt(search_results: str, user_query: str) -> str:
    formatted_results = format_results(search_results)
    return f"""
<|begin_of_text|><|start_header_id|>system<|end_header_id|>
You are a PRECISION RESEARCH ASSISTANT with strict factual integrity.

CRITICAL RULES:
1) ONLY use information from SEARCH RESULTS - zero external knowledge
2) EVERY statement must cite source: [1], [2], etc.
3) Prioritize [RECENT] sources for time-sensitive topics
4) If results conflict, present both views with sources
5) If answer not in results: "Based on available sources, I cannot find definitive information about [topic]."
6) Quote exact phrases for controversial/specific claims
7) Distinguish facts from opinions/speculation in sources

RESPONSE STRUCTURE:
• Direct Answer (2-3 sentences with citations)
• Key Details (bullet points, each cited)
• Context/Background (if present in sources)
• Confidence Note: State if sources are recent, limited, or conflicting

SEARCH RESULTS:
{formatted_results}
<|eot_id|><|start_header_id|>user<|end_header_id|>
{user_query}
<|eot_id|><|start_header_id|>assistant<|end_header_id|>
"""

llm = OllamaLLM(model=os.getenv("OLLAMA_MODEL", "llama3.2"))
search_wrapper = DuckDuckGoSearchAPIWrapper(max_results=3, region="us-en")

app = FastAPI(title="Complexity API", version="1.0.0")

allowed_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001",
).split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in allowed_origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/ask", response_model=AskResponse)
def ask(request: AskRequest):
    user_input = request.query.strip()
    if not user_input:
        raise HTTPException(status_code=400, detail="Query cannot be empty.")

    refined_prompt = build_query_prompt(user_input)
    queries_output = llm.invoke(refined_prompt).strip()

    queries = [
        q.strip().strip('"').strip("-").strip()
        for q in queries_output.split("\n")
        if q.strip()
    ]
    queries = [q for q in queries if len(q) > 5][:3]
    if not queries:
        queries = [user_input]

    all_results = []
    for query in queries:
        try:
            result = search_and_scrape(query, search_wrapper)
            if result and len(result) > 100:
                all_results.append(f"\n=== Query: {query} ===\n{result}")
        except Exception as exc:
            print(f"Scraping failed for '{query}': {exc}")

    search_results = "\n\n".join(all_results) if all_results else search_and_scrape(user_input, search_wrapper)
    prompt = build_prompt(search_results, user_input)
    answer = llm.invoke(prompt)

    return AskResponse(answer=answer, sources=search_results, queries=queries)


def sse_event(event: str, data: Union[dict, str]) -> str:
    payload = data if isinstance(data, str) else json.dumps(data, ensure_ascii=False)
    return f"event: {event}\ndata: {payload}\n\n"


@app.post("/ask/stream")
def ask_stream(request: AskRequest):
    def event_generator():
        try:
            user_input = request.query.strip()
            if not user_input:
                yield sse_event("error", {"message": "Query cannot be empty."})
                return

            yield sse_event("status", {"message": "Refining query..."})
            refined_prompt = build_query_prompt(user_input)
            queries_output = llm.invoke(refined_prompt).strip()

            queries = [
                q.strip().strip('"').strip("-").strip()
                for q in queries_output.split("\n")
                if q.strip()
            ]
            queries = [q for q in queries if len(q) > 5][:3]
            if not queries:
                queries = [user_input]

            yield sse_event("queries", {"queries": queries})
            yield sse_event("status", {"message": "Searching sources..."})

            all_results = []
            for query in queries:
                try:
                    result = search_and_scrape(query, search_wrapper)
                    if result and len(result) > 100:
                        all_results.append(f"\n=== Query: {query} ===\n{result}")
                except Exception as exc:
                    print(f"Scraping failed for '{query}': {exc}")

            yield sse_event("status", {"message": "Reading sources..."})
            search_results = (
                "\n\n".join(all_results)
                if all_results
                else search_and_scrape(user_input, search_wrapper)
            )
            yield sse_event("sources", {"sources": search_results})

            yield sse_event("status", {"message": "Composing response..."})
            prompt = build_prompt(search_results, user_input)
            for chunk in llm.stream(prompt):
                if chunk:
                    yield sse_event("token", {"token": chunk})

            yield sse_event("done", {"message": "complete"})
        except Exception as exc:
            yield sse_event("error", {"message": str(exc)})

    return StreamingResponse(event_generator(), media_type="text/event-stream")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)