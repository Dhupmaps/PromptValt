from langgraph.graph import StateGraph, END
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, SystemMessage, BaseMessage
from typing import TypedDict, List, Annotated
import operator
import os

# Define State
class AgentState(TypedDict):
    messages: Annotated[List[BaseMessage], operator.add]
    system_prompt: str
    model_name: str
    temperature: float
    final_response: str

# Define Nodes
async def call_model(state: AgentState):
    model_name = state.get("model_name", "gpt-4o")
    temperature = state.get("temperature", 0.7)
    system_prompt = state.get("system_prompt", "You are a helpful assistant.")
    
    # Initialize LLM
    llm = ChatOpenAI(
        model=model_name,
        temperature=temperature,
        api_key=os.getenv("OPENAI_API_KEY")
    )
    
    messages = [SystemMessage(content=system_prompt)] + state["messages"]
    response = await llm.ainvoke(messages)
    
    return {"messages": [response], "final_response": response.content}

# Define Graph
def create_agent_graph():
    workflow = StateGraph(AgentState)
    
    workflow.add_node("agent", call_model)
    workflow.set_entry_point("agent")
    workflow.add_edge("agent", END)
    
    return workflow.compile()
