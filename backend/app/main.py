import json, os
from datetime import datetime
from fastapi import FastAPI, UploadFile, File, Form, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func
from sqlalchemy.orm import Session
from dotenv import load_dotenv

load_dotenv()

from .database import Base, engine, get_db
from .models import User, Scan, EWasteItem, RecyclingCentre, ChatHistory
from .schemas import RegisterRequest, LoginRequest, ItemCreate, StatusUpdate, ChatRequest, CentreCreate
from .core import hash_password, verify_password, create_token, current_user, require_admin
from .ai import classify_image, reclassify_category

Base.metadata.create_all(bind=engine)

# Add columns for databases created before local demo centre fields were introduced.
import sqlite3
with sqlite3.connect("ecointel.db") as migration_db:
    existing = {row[1] for row in migration_db.execute("PRAGMA table_info(recycling_centres)").fetchall()}
    if "state" not in existing:
        migration_db.execute("ALTER TABLE recycling_centres ADD COLUMN state VARCHAR")
    if "pin_code" not in existing:
        migration_db.execute("ALTER TABLE recycling_centres ADD COLUMN pin_code VARCHAR")

def seed_recycling_centres():
    db = next(get_db())
    try:
        if db.query(RecyclingCentre).count() == 0:
            db.add_all([
                RecyclingCentre(name="Demo Chennai E-Waste Collection Point", address="Sample Address 1", city="Chennai", state="Tamil Nadu", pin_code="600001", phone="Not provided", facility_type="Collection Point", verification_status="Demo / Unverified", source="Locally seeded demonstration record"),
                RecyclingCentre(name="Demo Bengaluru E-Waste Collection Point", address="Sample Address 2", city="Bengaluru", state="Karnataka", pin_code="560001", phone="Not provided", facility_type="Collection Point", verification_status="Demo / Unverified", source="Locally seeded demonstration record"),
                RecyclingCentre(name="Demo Delhi E-Waste Collection Point", address="Sample Address 3", city="New Delhi", state="Delhi", pin_code="110001", phone="Not provided", facility_type="Collection Point", verification_status="Demo / Unverified", source="Locally seeded demonstration record"),
            ])
            db.commit()
    finally:
        db.close()
seed_recycling_centres()
os.makedirs("uploads", exist_ok=True)
app = FastAPI(title="ECOINTEL API", version="1.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

@app.get("/api/health")
def health():
    try:
        db = next(get_db())
        db.execute(__import__("sqlalchemy").text("SELECT 1"))
        db.close()
        return {"status": "ok", "service": "ECOINTEL", "database": "connected", "external_services": "none required"}
    except Exception as exc:
        return {"status": "degraded", "service": "ECOINTEL", "database": "unavailable", "external_services": "none required", "detail": str(exc)}

@app.post("/api/auth/register")
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(func.lower(User.email) == payload.email.lower()).first():
        raise HTTPException(409, "An account with this email already exists")
    user = User(name=payload.name.strip(), email=payload.email.lower().strip(), password_hash=hash_password(payload.password))
    db.add(user); db.commit(); db.refresh(user)
    return {"access_token": create_token(user.id), "token_type": "bearer",
            "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role}}

@app.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(func.lower(User.email) == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(401, "Invalid email or password")
    return {"access_token": create_token(user.id), "token_type": "bearer",
            "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role}}

@app.get("/api/auth/me")
def me(user: User = Depends(current_user)):
    return {"id": user.id, "name": user.name, "email": user.email, "role": user.role}

@app.post("/api/auth/logout")
def logout():
    return {"logged_out": True}

ALLOWED_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}

@app.post("/api/scan/classify")
async def classify(image: UploadFile = File(...), product_name: str = Form(""),
                   brand: str = Form(""), age: str = Form(""), condition: str = Form(""),
                   damaged: str = Form("false"), observations: str = Form(""),
                   user: User = Depends(current_user), db: Session = Depends(get_db)):
    if image.content_type not in ALLOWED_TYPES:
        raise HTTPException(415, "Upload a JPEG, PNG or WebP image")
    content = await image.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(413, "Image exceeds 10 MB")
    if not content:
        raise HTTPException(400, "The uploaded image is empty")
    try:
        result = classify_image(content, image.content_type,
            {"product_name": product_name, "brand": brand, "age": age, "condition": condition,
             "damaged": damaged, "observations": observations})
    except Exception as exc:
        raise HTTPException(422, f"Local image analysis could not process the image: {exc}")
    filename = f"{user.id}_{datetime.utcnow().strftime('%Y%m%d%H%M%S%f')}{ALLOWED_TYPES[image.content_type]}"
    with open(os.path.join("uploads", filename), "wb") as f:
        f.write(content)
    scan = Scan(user_id=user.id, image_reference=f"/uploads/{filename}", result_json=json.dumps(result))
    db.add(scan); db.commit(); db.refresh(scan)
    return {"scan_id": scan.id, "image_reference": scan.image_reference, **result}

@app.post("/api/scan/{scan_id}/correct")
def correct_scan(scan_id: int, category: str = Form(...), user: User = Depends(current_user), db: Session = Depends(get_db)):
    scan = db.get(Scan, scan_id)
    if not scan or scan.user_id != user.id:
        raise HTTPException(404, "Scan not found")
    try:
        result = reclassify_category(category)
    except ValueError as exc:
        raise HTTPException(422, str(exc))
    scan.result_json = json.dumps(result)
    db.commit()
    return {"scan_id": scan.id, "image_reference": scan.image_reference, **result}

@app.get("/api/scan/history")
def scan_history(user: User = Depends(current_user), db: Session = Depends(get_db)):
    scans = db.query(Scan).filter(Scan.user_id == user.id).order_by(Scan.created_at.desc()).all()
    return [{"id": s.id, "image_reference": s.image_reference, "created_at": s.created_at,
             "result": json.loads(s.result_json)} for s in scans]

@app.get("/api/scan/{scan_id}")
def scan_detail(scan_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    scan = db.get(Scan, scan_id)
    if not scan or scan.user_id != user.id:
        raise HTTPException(404, "Scan not found")
    return {"id": scan.id, "image_reference": scan.image_reference, "created_at": scan.created_at,
            "result": json.loads(scan.result_json)}

@app.post("/api/items")
def create_item(payload: ItemCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    item = EWasteItem(user_id=user.id, item_name=payload.item_name, category=payload.category,
                      status=payload.status, image_reference=payload.image_reference,
                      result_json=json.dumps(payload.result_json) if payload.result_json else None)
    db.add(item); db.commit(); db.refresh(item)
    return item_response(item)

@app.get("/api/items")
def items(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return [item_response(i) for i in db.query(EWasteItem).filter(EWasteItem.user_id == user.id).order_by(EWasteItem.created_at.desc()).all()]

@app.get("/api/items/{item_id}")
def item_detail(item_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    item = db.get(EWasteItem, item_id)
    if not item or item.user_id != user.id:
        raise HTTPException(404, "Item not found")
    return item_response(item)

@app.patch("/api/items/{item_id}/status")
def update_status(item_id: int, payload: StatusUpdate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    allowed = {"Identified","Pending Collection","Ready for Recycling","Handed Over","Recycling Completed"}
    if payload.status not in allowed:
        raise HTTPException(422, "Invalid collection status")
    item = db.get(EWasteItem, item_id)
    if not item or item.user_id != user.id:
        raise HTTPException(404, "Item not found")
    item.status = payload.status
    db.commit()
    return item_response(item)

@app.delete("/api/items/{item_id}")
def delete_item(item_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    item = db.get(EWasteItem, item_id)
    if not item or item.user_id != user.id:
        raise HTTPException(404, "Item not found")
    db.delete(item); db.commit()
    return {"deleted": True}

def item_response(i):
    return {"id": i.id, "item_name": i.item_name, "category": i.category, "status": i.status,
            "image_reference": i.image_reference, "recycling_centre": i.recycling_centre,
            "created_at": i.created_at, "updated_at": i.updated_at,
            "result": json.loads(i.result_json) if i.result_json else None}

@app.get("/api/recycling-centres")
def centres(query: str = "", city: str = "", pin_code: str = "", facility_type: str = "",
            db: Session = Depends(get_db)):
    rows = db.query(RecyclingCentre)
    if query.strip():
        like = f"%{query.strip()}%"
        rows = rows.filter(func.lower(RecyclingCentre.name).like(func.lower(like)))
    if city.strip():
        rows = rows.filter(func.lower(RecyclingCentre.city).like(f"%{city.strip().lower()}%"))
    if pin_code.strip():
        rows = rows.filter(RecyclingCentre.pin_code.like(f"%{pin_code.strip()}%"))
    if facility_type.strip():
        rows = rows.filter(func.lower(RecyclingCentre.facility_type).like(f"%{facility_type.strip().lower()}%"))
    records = rows.all()
    return [{"id": r.id, "name": r.name, "address": r.address, "city": r.city,
             "state": r.state, "pin_code": r.pin_code, "phone": r.phone, "website": r.website,
             "facility_type": r.facility_type, "verification_status": r.verification_status,
             "source": r.source} for r in records]

@app.get("/api/recycling-centres/nearby")
def nearby(query: str = "", city: str = "", pin_code: str = "", facility_type: str = "",
           db: Session = Depends(get_db)):
    return {"data_source": "Local SQLite demo database",
            "results": centres(query or city or "", city, pin_code, facility_type, db),
            "note": "All records are locally seeded demo records and are not CPCB-authorized unless independently verified."}

@app.get("/api/recycling-centres/{centre_id}")
def centre_detail(centre_id: int, db: Session = Depends(get_db)):
    centre = db.get(RecyclingCentre, centre_id)
    if not centre: raise HTTPException(404, "Centre not found")
    return {"id": centre.id, "name": centre.name, "address": centre.address, "city": centre.city,
            "state": centre.state, "pin_code": centre.pin_code, "phone": centre.phone,
            "website": centre.website, "facility_type": centre.facility_type,
            "verification_status": centre.verification_status, "source": centre.source}

@app.get("/api/analytics/overview")
def analytics(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(EWasteItem).filter(EWasteItem.user_id == user.id).all()
    completed = sum(r.status == "Recycling Completed" for r in rows)
    active = sum(r.status not in {"Recycling Completed"} for r in rows)
    categories = {}
    for r in rows:
        categories[r.category or "Other"] = categories.get(r.category or "Other", 0) + 1
    return {"total_identified": len(rows), "items_collected": sum(r.status in {"Handed Over","Recycling Completed"} for r in rows),
            "items_recycled": completed, "items_pending": active,
            "category_distribution": [{"name": k, "value": v} for k, v in categories.items()],
            "estimate_label": "Values are from actual database records; material weight estimates are not calculated."}

@app.get("/api/analytics/monthly")
def monthly(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(EWasteItem).filter(EWasteItem.user_id == user.id).all()
    buckets = {}
    for r in rows:
        month = r.created_at.strftime("%Y-%m")
        buckets.setdefault(month, {"month": month, "identified": 0, "recycled": 0})
        buckets[month]["identified"] += 1
        buckets[month]["recycled"] += r.status == "Recycling Completed"
    return sorted(buckets.values(), key=lambda x: x["month"])

@app.get("/api/analytics/materials")
def materials(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return {"materials": [], "estimate_label": "No material quantities are estimated without verified device composition."}

@app.post("/api/chat/message")
def chat(payload: ChatRequest, user: User = Depends(current_user), db: Session = Depends(get_db)):
    text = payload.message.lower()
    if "battery" in text or "swollen" in text or "leak" in text:
        reply = ("Do not charge, puncture, crush or dismantle a swollen, leaking or damaged battery. "
                 "Move away from heat and flame, avoid handling it unnecessarily, and contact local emergency services "
                 "or a specialized battery/e-waste collection service.")
        source_status = "Local battery safety guidance"
    elif "copper" in text or "material" in text or "plastic" in text or "pcb" in text:
        reply = ("Common recoverable materials include copper, aluminium, steel, glass and plastic. "
                 "Electronic connectors may contain gold-bearing components and circuit boards may contain valuable metals. "
                 "These are device-composition estimates, not visually confirmed quantities.")
        source_status = "Local knowledge base"
    elif "cable" in text or "charger" in text:
        reply = ("Keep cables and chargers intact. Remove damaged or swollen battery-containing devices from use. "
                 "A collection point can recover copper and plastics without users dismantling the cable.")
        source_status = "Local knowledge base"
    elif "laptop" in text or "computer" in text:
        reply = ("Back up data, sign out of accounts and use manufacturer-supported data reset guidance before handover. "
                 "Keep the device intact and use an authorized or verified e-waste collection channel.")
        source_status = "Local safety and recycling guidance"
    else:
        reply = ("Keep the device intact, avoid dismantling, back up or erase data when applicable, "
                 "and hand it to an appropriate official or independently verified e-waste collection point.")
        source_status = "Local knowledge-based guidance"
    db.add(ChatHistory(user_id=user.id, role="user", message=payload.message))
    db.add(ChatHistory(user_id=user.id, role="assistant", message=reply, source_status=source_status))
    db.commit()
    return {"message": reply, "source_status": source_status,
            "sources": [], "engine": "Local keyword and intent knowledge base"}

@app.get("/api/chat/history")
def chat_history(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(ChatHistory).filter(ChatHistory.user_id == user.id).order_by(ChatHistory.created_at).all()
    return [{"id": r.id, "role": r.role, "message": r.message, "source_status": r.source_status,
             "created_at": r.created_at} for r in rows]

@app.get("/api/admin/overview")
def admin_overview(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return {"users": db.query(func.count(User.id)).scalar(), "scans": db.query(func.count(Scan.id)).scalar(),
            "items": db.query(func.count(EWasteItem.id)).scalar(),
            "recycling_completions": db.query(func.count(EWasteItem.id)).filter(EWasteItem.status == "Recycling Completed").scalar()}

@app.get("/api/admin/users")
def admin_users(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return [{"id": u.id, "name": u.name, "email": u.email, "role": u.role, "created_at": u.created_at}
            for u in db.query(User).all()]

@app.get("/api/admin/recycling-centres")
def admin_centres(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    records = db.query(RecyclingCentre).all()
    return [{"id": r.id, "name": r.name, "address": r.address, "city": r.city,
             "state": r.state, "pin_code": r.pin_code, "phone": r.phone,
             "website": r.website, "facility_type": r.facility_type,
             "verification_status": r.verification_status, "source": r.source} for r in records]

@app.post("/api/admin/recycling-centres")
def admin_add_centre(payload: CentreCreate, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    centre = RecyclingCentre(**payload.model_dump())
    db.add(centre)
    db.commit()
    db.refresh(centre)
    return {"id": centre.id, "name": centre.name, "address": centre.address, "city": centre.city,
            "state": centre.state, "pin_code": centre.pin_code, "facility_type": centre.facility_type,
            "verification_status": centre.verification_status, "source": centre.source}

@app.patch("/api/admin/recycling-centres/{centre_id}")
def admin_update_centre(centre_id: int, payload: CentreCreate, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    centre = db.get(RecyclingCentre, centre_id)
    if not centre:
        raise HTTPException(404, "Recycling centre not found")
    for key, value in payload.model_dump().items():
        setattr(centre, key, value)
    db.commit()
    db.refresh(centre)
    return {"id": centre.id, "name": centre.name, "address": centre.address, "city": centre.city,
            "state": centre.state, "pin_code": centre.pin_code, "facility_type": centre.facility_type,
            "verification_status": centre.verification_status, "source": centre.source}
