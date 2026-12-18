from fastapi import APIRouter, Request

router = APIRouter(prefix="/api/interviews", tags=["报告"])


@router.get("/{sid}/report")
async def report(sid: str, request: Request):
    return await request.app.state.service.report(sid)
