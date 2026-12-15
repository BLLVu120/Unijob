from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel

from unijob.db.connection import DB
from unijob.db.transaction import add_transaction, get_transaction_by_id, update_transaction

router = APIRouter(
    prefix="/transaction",
    tags=["Transaction"]
)

class Transaction(BaseModel):
    transaction_id: Optional[str] = None
    user_id: Optional[str] = None
    amount: Optional[int] = None
    currency: Optional[str] = None
    status: Optional[str] = None
    provider_id: Optional[str] = None


@router.post("/add")
def add_transactions(transaction_data: Transaction):

    db = DB()
    connection = db.connect()
    engine = connection["engine"]

    stmt = add_transaction(engine, transaction_data.dict())

    if stmt['status'] is False:
        return {
            "status": False,
            "error": stmt['error']
        }

    return {
        "status": True,
        "message": stmt['message']
    }

@router.post("/update")
def update_transactions(transaction_data: Transaction):

    db = DB()
    connection = db.connect()
    engine = connection["engine"]

    stmt = update_transaction(engine, transaction_data.dict())

    if stmt['status'] is False:
        return {
            "status": False,
            "error": stmt['error']
        }

    return {
        "status": True,
        "message": stmt['message']
    }

@router.get("/get_transaction_by_id")
def get_transactions_by_id(id: str):
    db = DB()
    connection = db.connect()
    engine = connection["engine"]

    stmt = get_transaction_by_id(engine,id)

    if stmt['status'] is False:
        return {
            "status": False,
            "error": stmt['error']
        }
    transactions = [dict(row._mapping) for row in stmt["transaction"]]
    return {
        "status": True,
        "transactions": transactions
    }
