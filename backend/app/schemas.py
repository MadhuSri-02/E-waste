from pydantic import BaseModel, Field
from typing import Any, Optional

class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: str
    password: str = Field(min_length=8, max_length=128)

class LoginRequest(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

class ItemCreate(BaseModel):
    item_name: str
    category: Optional[str] = None
    status: str = "Identified"
    result_json: Optional[Any] = None
    image_reference: Optional[str] = None

class StatusUpdate(BaseModel):
    status: str

class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)

class CentreCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    address: str = ""
    city: str = ""
    state: str = ""
    pin_code: str = ""
    phone: str = ""
    website: str = ""
    facility_type: str = "Collection Point"
    verification_status: str = "Demo / Unverified"
    source: str = "Locally entered record"
