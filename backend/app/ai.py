import io
from PIL import Image, ImageStat
import cv2
import numpy as np

DEVICE_KNOWLEDGE = {
    "Smartphone": {"category": "Consumer Electronics", "subcategory": "Mobile Device", "recyclability": "High", "hazard": "Medium", "materials": ["Copper", "Aluminium", "Glass", "Plastic", "Lithium-ion battery", "Printed circuit boards"]},
    "Laptop": {"category": "Consumer Electronics", "subcategory": "Computer", "recyclability": "High", "hazard": "Medium", "materials": ["Copper", "Aluminium", "Steel", "Plastic", "Lithium-ion battery", "Printed circuit boards"]},
    "Desktop computer": {"category": "Consumer Electronics", "subcategory": "Computer", "recyclability": "High", "hazard": "Medium", "materials": ["Steel", "Aluminium", "Copper", "Printed circuit boards", "Plastic"]},
    "Battery": {"category": "Battery Waste", "subcategory": "Battery", "recyclability": "Medium", "hazard": "High", "materials": ["Lithium-ion battery", "Copper", "Steel"]},
    "Charger": {"category": "Electrical Accessories", "subcategory": "Power Adapter", "recyclability": "Medium", "hazard": "Low", "materials": ["Copper", "Plastic", "Steel"]},
    "Circuit board": {"category": "Electronic Components", "subcategory": "Printed Circuit Board", "recyclability": "High", "hazard": "Medium", "materials": ["Gold-bearing connectors", "Copper", "Printed circuit boards"]},
    "Television": {"category": "Consumer Electronics", "subcategory": "Display Appliance", "recyclability": "High", "hazard": "Medium", "materials": ["Glass", "Plastic", "Steel", "Copper", "Printed circuit boards"]},
    "Printer": {"category": "Office Equipment", "subcategory": "Printing Device", "recyclability": "Medium", "hazard": "Medium", "materials": ["Plastic", "Steel", "Copper", "Printed circuit boards"]},
    "Keyboard": {"category": "Computer Peripherals", "subcategory": "Input Device", "recyclability": "Medium", "hazard": "Low", "materials": ["Plastic", "Copper", "Printed circuit boards"]},
    "Computer mouse": {"category": "Computer Peripherals", "subcategory": "Input Device", "recyclability": "Medium", "hazard": "Low", "materials": ["Plastic", "Copper"]},
    "Tablet": {"category": "Consumer Electronics", "subcategory": "Mobile Device", "recyclability": "High", "hazard": "Medium", "materials": ["Lithium-ion battery", "Glass", "Aluminium", "Plastic", "Printed circuit boards"]},
    "Headphones": {"category": "Consumer Electronics", "subcategory": "Audio Device", "recyclability": "Medium", "hazard": "Low", "materials": ["Copper", "Plastic", "Aluminium"]},
    "Cables": {"category": "Electrical Accessories", "subcategory": "Cable", "recyclability": "High", "hazard": "Low", "materials": ["Copper", "Plastic"]},
    "Electronic appliance": {"category": "Electrical Appliances", "subcategory": "Electronic Appliance", "recyclability": "Medium", "hazard": "Medium", "materials": ["Steel", "Copper", "Plastic", "Printed circuit boards"]},
}

def _features(image_bytes):
    pil = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    pil.thumbnail((512, 512))
    arr = np.array(pil)
    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
    mean = float(ImageStat.Stat(pil).mean[0])
    brightness = float(np.mean(gray))
    dark_ratio = float(np.mean(gray < 70))
    edge_density = float(np.mean(cv2.Canny(gray, 80, 160) > 0))
    return pil.size, arr, brightness, dark_ratio, edge_density

def _classify_from_details(details, features):
    text = " ".join(str(details.get(k, "")) for k in ("product_name", "brand", "observations")).lower()
    aliases = {
        "Smartphone": ["phone", "smartphone", "mobile"],
        "Laptop": ["laptop", "notebook"],
        "Desktop computer": ["desktop", "cpu", "computer tower"],
        "Battery": ["battery", "cell", "power bank"],
        "Charger": ["charger", "adapter", "power brick"],
        "Circuit board": ["circuit board", "pcb", "motherboard"],
        "Television": ["television", "tv", "monitor"],
        "Printer": ["printer", "scanner"],
        "Keyboard": ["keyboard"],
        "Computer mouse": ["mouse"],
        "Tablet": ["tablet", "ipad"],
        "Headphones": ["headphone", "earphone", "earbud"],
        "Cables": ["cable", "wire", "cord"],
    }
    for device, words in aliases.items():
        if any(word in text for word in words):
            return device, 72

    size, arr, brightness, dark_ratio, edge_density = features
    width, height = size
    aspect = width / max(height, 1)
    if aspect > 1.25 and edge_density > 0.07:
        return "Laptop", 48
    if 0.55 < aspect < 0.85 and dark_ratio > 0.12:
        return "Smartphone", 42
    if aspect > 1.15:
        return "Television", 38
    return "Electronic appliance", 34

def classify_image(image_bytes, mime_type, details):
    features = _features(image_bytes)
    detected, confidence = _classify_from_details(details, features)
    knowledge = DEVICE_KNOWLEDGE[detected]
    damaged = str(details.get("damaged", "false")).lower() == "true"
    condition = str(details.get("condition", "")).lower()
    hazard = knowledge["hazard"]
    if damaged or "swollen" in str(details.get("observations", "")).lower():
        hazard = "High"
    priority = 45
    priority += {"Low": 5, "Medium": 15, "High": 30}.get(hazard, 10)
    priority += 10 if damaged or condition == "damaged" else 0
    priority = min(priority, 100)

    material_objects = [
        {"material": material, "description": "Potentially recoverable based on the selected/local device knowledge base; not visually confirmed."}
        for material in knowledge["materials"]
    ]
    safety = [
        "Do not place this item in regular household waste.",
        "Keep the device intact and do not dismantle or puncture batteries.",
    ]
    if hazard == "High":
        safety.insert(0, "Urgent: do not charge or handle a swollen, leaking, overheated or damaged battery unnecessarily; contact a specialized battery/e-waste handler.")
    instructions = [
        {"title": "Prepare safely", "details": "Back up data and use the manufacturer-supported reset process where appropriate. Keep batteries intact."},
        {"title": "Pack securely", "details": "Switch the device off, prevent accidental activation, and use a rigid, dry container."},
        {"title": "Use an appropriate channel", "details": "Hand the item to an independently verified or local authorized e-waste collection service."},
    ]
    return {
        "item_name": details.get("product_name") or detected,
        "category": knowledge["category"],
        "subcategory": knowledge["subcategory"],
        "detected_condition": "Damaged" if damaged or condition == "damaged" else (details.get("condition") or "Unknown"),
        "confidence_score": confidence,
        "recyclability": knowledge["recyclability"],
        "hazard_level": hazard,
        "recycling_priority": priority,
        "estimated_recoverable_materials": material_objects,
        "disposal_instructions": instructions,
        "safety_warnings": safety,
        "recommended_recycling_method": "Use a collection channel appropriate for the detected device and battery type.",
        "verification_sources": [],
        "classification_engine": "Local image-assisted rule-based classification",
        "detected_vs_inferred": "Device category is inferred from submitted details and limited image features; internal components are not visually confirmed.",
        "caveat": "This local rule-based engine may be inaccurate. Please select or correct the device category manually.",
        "correction_required": confidence < 55,
        "available_categories": list(DEVICE_KNOWLEDGE.keys()),
    }

def reclassify_category(category, details=None):
    if category not in DEVICE_KNOWLEDGE:
        raise ValueError("Unknown device category")
    knowledge = DEVICE_KNOWLEDGE[category]
    details = details or {}
    damaged = str(details.get("damaged", "false")).lower() == "true"
    priority = 45 + {"Low": 5, "Medium": 15, "High": 30}.get(knowledge["hazard"], 10)
    priority += 10 if damaged else 0
    return {
        "item_name": details.get("product_name") or category,
        "category": knowledge["category"],
        "subcategory": knowledge["subcategory"],
        "detected_condition": "Damaged" if damaged else "Unknown",
        "confidence_score": 100,
        "recyclability": knowledge["recyclability"],
        "hazard_level": "High" if damaged else knowledge["hazard"],
        "recycling_priority": min(priority, 100),
        "estimated_recoverable_materials": [
            {"material": material, "description": "Potentially recoverable based on local device knowledge; not visually confirmed."}
            for material in knowledge["materials"]
        ],
        "disposal_instructions": [
            {"title": "Prepare safely", "details": "Back up data and use manufacturer-supported reset guidance where appropriate."},
            {"title": "Pack securely", "details": "Prevent accidental activation and use a rigid, dry container."},
            {"title": "Use an appropriate channel", "details": "Use a locally verified e-waste or battery collection channel."},
        ],
        "safety_warnings": ["Do not dismantle or puncture the device or battery.", "Do not place e-waste in regular household waste."],
        "recommended_recycling_method": "Use an appropriate collection channel for the selected device and battery type.",
        "verification_sources": [],
        "classification_engine": "User-corrected local category knowledge base",
        "detected_vs_inferred": "Materials are inferred from the selected category, not visually confirmed.",
        "caveat": "Manually corrected category; external visual accuracy is not claimed.",
        "correction_required": False,
        "available_categories": list(DEVICE_KNOWLEDGE.keys()),
    }
