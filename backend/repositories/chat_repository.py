"""ChatHistory repository — isolates conversation history persistence from AI routers."""
import logging

from sqlalchemy.orm import Session

from backend.models import ChatHistory

logger = logging.getLogger(__name__)


class ChatRepository:
    def __init__(self, db: Session):
        self._db = db

    def get_session_messages(self, session_id: str) -> list[dict[str, str]]:
        records = (
            self._db.query(ChatHistory)
            .filter(ChatHistory.session_id == session_id)
            .order_by(ChatHistory.created_at.asc())
            .all()
        )
        return [{"role": r.role, "content": r.content} for r in records]

    def save_turn(
        self,
        session_id: str,
        user_message: str,
        assistant_response: str,
        intent_detected: str | None,
        context_used: list[str] | None,
    ) -> None:
        try:
            self._db.add(ChatHistory(session_id=session_id, role="user", content=user_message))
            self._db.add(
                ChatHistory(
                    session_id=session_id,
                    role="assistant",
                    content=assistant_response,
                    intent_detected=intent_detected,
                    context_used=context_used,
                )
            )
            self._db.commit()
        except Exception as e:
            logger.error(f"Failed to write chat history: {e}")
            self._db.rollback()
