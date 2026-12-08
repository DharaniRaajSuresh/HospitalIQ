"""AI chat and suggestions endpoints."""
from fastapi import APIRouter, Depends
from pydantic import BaseModel

from backend.ai.ai_assistant import HospitalAIAssistant
from backend.auth import require_user
from backend.database import get_db
from backend.models import User
from backend.repositories.bed_repository import BedRepository
from backend.repositories.chat_repository import ChatRepository
from backend.repositories.hospital_repository import HospitalRepository
from backend.repositories.mortality_repository import MortalityRepository
from backend.repositories.patient_repository import PatientRepository

router = APIRouter(tags=["AI"], prefix="/api/v1/ai")


class ChatRequest(BaseModel):
    message: str
    session_id: str


def get_ai_assistant(db=Depends(get_db)) -> HospitalAIAssistant:
    return HospitalAIAssistant(
        BedRepository(db),
        MortalityRepository(db),
        HospitalRepository(db),
        db,
        PatientRepository(db),
    )


@router.post("/chat")
async def ai_chat(
    request: ChatRequest,
    db=Depends(get_db),
    assistant: HospitalAIAssistant = Depends(get_ai_assistant),
    _: User = Depends(require_user),
):
    chat_repo = ChatRepository(db)
    chat_history = chat_repo.get_session_messages(request.session_id)
    result = assistant.chat(request.message, chat_history)
    chat_repo.save_turn(
        request.session_id,
        request.message,
        result["response"],
        result["intent_detected"],
        result["context_used"],
    )
    return result


@router.get("/suggestions")
async def ai_suggestions(
    assistant: HospitalAIAssistant = Depends(get_ai_assistant),
    _: User = Depends(require_user),
):
    return assistant.get_suggested_questions()
