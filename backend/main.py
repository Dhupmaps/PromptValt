import time
from typing import List
from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.exc import IntegrityError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

import models
import schemas
from database import get_db, engine
from agent import create_agent_graph
from langchain_core.messages import HumanMessage

app = FastAPI()

# --- CORS ---
# For local development, allow all origins to avoid port/CORS issues.
# This is safe only for dev; in production you should lock this down.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Simple static UI (no React/Vite) served from /app
app.mount("/app", StaticFiles(directory="static", html=True), name="app")

@app.on_event("startup")
async def startup():
    async with engine.begin() as conn:
        # await conn.run_sync(models.Base.metadata.create_all) # Done in init_db.py
        pass

@app.get("/")
def read_root():
    return {"message": "Welcome to PromptVault API"}

# --- Project Endpoints ---
@app.post("/projects/", response_model=schemas.Project)
async def create_project(project: schemas.ProjectCreate, db: AsyncSession = Depends(get_db)):
    try:
        db_project = models.Project(name=project.name)
        db.add(db_project)
        await db.commit()
        await db.refresh(db_project)
        # Use Pydantic model to properly serialize
        return schemas.Project.model_validate({
            "id": db_project.id,
            "name": db_project.name,
            "created_at": db_project.created_at,
            "experiments": []
        })
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Project with this name already exists")
    except Exception as e:
        print(f"ERROR CREATING PROJECT: {e}")
        import traceback
        traceback.print_exc()
        # Return more detailed error for debugging
        error_detail = f"Database Error: {str(e)}"
        print(f"Full error detail: {error_detail}")
        raise HTTPException(status_code=500, detail=error_detail)

@app.get("/projects/", response_model=List[schemas.Project])
async def read_projects(skip: int = 0, limit: int = 100, db: AsyncSession = Depends(get_db)):
    try:
        result = await db.execute(select(models.Project).offset(skip).limit(limit))
        projects = result.scalars().all()
        # Convert to Pydantic models to avoid relationship serialization issues
        return [
            schemas.Project(
                id=p.id,
                name=p.name,
                created_at=p.created_at,
                experiments=[]
            )
            for p in projects
        ]
    except Exception as e:
        print(f"ERROR FETCHING PROJECTS: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Database Error: {str(e)}")

@app.get("/projects/{project_id}", response_model=schemas.Project)
async def read_project(project_id: int, db: AsyncSession = Depends(get_db)):
    try:
        result = await db.execute(select(models.Project).where(models.Project.id == project_id))
        project = result.scalars().first()
        if project is None:
            raise HTTPException(status_code=404, detail="Project not found")
        
        # Return as dict to avoid relationship serialization issues
        return {
            "id": project.id,
            "name": project.name,
            "created_at": project.created_at,
            "experiments": []
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"ERROR FETCHING PROJECT: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Database Error: {str(e)}")

# --- Snippet Endpoints ---
@app.get("/projects/{project_id}/snippets/", response_model=List[schemas.Snippet])
async def read_snippets(project_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(models.Snippet).where(models.Snippet.project_id == project_id))
    snippets = result.scalars().all()
    return [{"id": s.id, "title": s.title, "content": s.content, "created_at": s.created_at, "project_id": s.project_id} for s in snippets]

@app.post("/projects/{project_id}/snippets/", response_model=schemas.Snippet)
async def create_snippet(project_id: int, snippet: schemas.SnippetCreate, db: AsyncSession = Depends(get_db)):
    db_snippet = models.Snippet(**snippet.dict(), project_id=project_id)
    db.add(db_snippet)
    await db.commit()
    await db.refresh(db_snippet)
    return {"id": db_snippet.id, "title": db_snippet.title, "content": db_snippet.content, "created_at": db_snippet.created_at, "project_id": db_snippet.project_id}

# --- Experiment Endpoints ---
@app.get("/projects/{project_id}/experiments/", response_model=List[schemas.Experiment])
async def read_experiments(project_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(models.Experiment).where(models.Experiment.project_id == project_id))
    experiments = result.scalars().all()
    return [
        {"id": e.id, "name": e.name, "model_name": e.model_name, "temperature": e.temperature,
         "system_prompt": e.system_prompt, "created_at": e.created_at, "project_id": e.project_id, "logs": []}
        for e in experiments
    ]

@app.post("/projects/{project_id}/experiments/", response_model=schemas.Experiment)
async def create_experiment(project_id: int, experiment: schemas.ExperimentCreate, db: AsyncSession = Depends(get_db)):
    db_experiment = models.Experiment(**experiment.dict(), project_id=project_id)
    db.add(db_experiment)
    await db.commit()
    await db.refresh(db_experiment)
    return {
        "id": db_experiment.id, "name": db_experiment.name, "model_name": db_experiment.model_name,
        "temperature": db_experiment.temperature, "system_prompt": db_experiment.system_prompt,
        "created_at": db_experiment.created_at, "project_id": db_experiment.project_id, "logs": []
    }

@app.get("/experiments/{experiment_id}/runs/", response_model=List[schemas.RunLog])
async def read_runs(experiment_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(models.RunLog).where(models.RunLog.experiment_id == experiment_id))
    runs = result.scalars().all()
    return [
        {"id": r.id, "user_input": r.user_input, "ai_response": r.ai_response, "latency_ms": r.latency_ms,
         "token_usage": r.token_usage, "metadata_json": r.metadata_json, "created_at": r.created_at, "experiment_id": r.experiment_id}
        for r in runs
    ]

# --- RunLog / Run Experiment (LangGraph + project snippets as context) ---
@app.post("/experiments/{experiment_id}/runs/", response_model=schemas.RunLog)
async def create_run_log(
    experiment_id: int, body: schemas.RunExperimentRequest, db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(models.Experiment).where(models.Experiment.id == experiment_id))
    experiment = result.scalars().first()
    if not experiment:
        raise HTTPException(status_code=404, detail="Experiment not found")

    # Load this project's snippets as context
    snip_result = await db.execute(select(models.Snippet).where(models.Snippet.project_id == experiment.project_id))
    snippets = snip_result.scalars().all()
    context_parts = [f"[{s.title}]\n{s.content}" for s in snippets]
    context_text = "\n\n".join(context_parts) if context_parts else "(No snippets added to this project yet.)"
    full_system_prompt = f"Context (use this when answering):\n{context_text}\n\n---\nSystem instructions:\n{experiment.system_prompt}"

    try:
        graph = create_agent_graph()
        inputs = {
            "messages": [HumanMessage(content=body.user_input)],
            "system_prompt": full_system_prompt,
            "model_name": experiment.model_name,
            "temperature": experiment.temperature,
        }
        start = time.time()
        final_state = await graph.ainvoke(inputs)
        latency_ms = int((time.time() - start) * 1000)
        ai_response = final_state["final_response"]
        token_usage = len(ai_response)
    except Exception as e:
        print(f"Agent error: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"LLM/Agent error: {str(e)}")

    db_run_log = models.RunLog(
        user_input=body.user_input,
        ai_response=ai_response,
        latency_ms=latency_ms,
        token_usage=token_usage,
        experiment_id=experiment_id,
        metadata_json={},
    )
    db.add(db_run_log)
    await db.commit()
    await db.refresh(db_run_log)
    return {
        "id": db_run_log.id, "user_input": db_run_log.user_input, "ai_response": db_run_log.ai_response,
        "latency_ms": db_run_log.latency_ms, "token_usage": db_run_log.token_usage,
        "metadata_json": db_run_log.metadata_json or {}, "created_at": db_run_log.created_at,
        "experiment_id": db_run_log.experiment_id
    }
