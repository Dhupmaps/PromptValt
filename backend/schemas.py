from pydantic import BaseModel
from typing import List, Optional, Any
from datetime import datetime

# --- RunLog Schemas ---
class RunLogBase(BaseModel):
    user_input: str
    ai_response: str
    latency_ms: int
    token_usage: Optional[int] = None
    metadata_json: Optional[dict] = None

class RunLogCreate(RunLogBase):
    pass

class RunExperimentRequest(BaseModel):
    """Body for running an experiment: only user_input is sent; backend generates response via LLM."""
    user_input: str

class RunLog(RunLogBase):
    id: int
    created_at: datetime
    experiment_id: int

    class Config:
        from_attributes = True

# --- Experiment Schemas ---
class ExperimentBase(BaseModel):
    name: str
    model_name: str
    temperature: float
    system_prompt: str

class ExperimentCreate(ExperimentBase):
    pass

class Experiment(ExperimentBase):
    id: int
    created_at: datetime
    project_id: int
    logs: List[RunLog] = []

    class Config:
        from_attributes = True

# --- Snippet Schemas ---
class SnippetBase(BaseModel):
    title: str
    content: str

class SnippetCreate(SnippetBase):
    pass

class Snippet(SnippetBase):
    id: int
    created_at: datetime
    project_id: int

    class Config:
        from_attributes = True

# --- Project Schemas ---
class ProjectBase(BaseModel):
    name: str

class ProjectCreate(ProjectBase):
    pass

class Project(ProjectBase):
    id: int
    created_at: datetime
    experiments: List[Experiment] = []

    class Config:
        from_attributes = True
