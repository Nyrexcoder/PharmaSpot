"""Jarvis batch fields. Labels follow the CRM, including its spellings."""
import re
CATALOGS = {
    "activity": ["Swarojgar & FTU", "Stand Promotion", "Mandi activity", "E-Commerce Hub",
        "Segment coverage", "Industrial coverage", "Area combing", "Driver baney Malik",
        "Stand Visit & Demos", "Customer Meet", "Health Checkup Camps", "Financer Meet",
        "Corridor Activity", "Influencer Meet", "Mechanic Meet", "Roadshow", "Product Launch",
        "Others", "Stand Mini Launches", "Captive D2D Visit", "Chai pe Charcha @ 3W Stand",
        "Haat Activity", "Dairy Collection Center Connect", "Toll Plaza Engagement",
        "Charging Station Meet", "Ask Euler’ Service Sessions", "Referral Lead Generation",
        "Transport Nagar/E-Comm Activity", "Self Employment - Porter", "Driver to Owner Program",
        "Segment Specific Activity"],
    "load": ["100 - 400", "500 - 800", "900 - 1200", "1300 - 1600", "1700 +"],
    "range": ["10 - 50", "51 - 100", "101 - 150", "151 - 200", "201 - 250", "250 +"],
    "segment": ["Agriculture", "Automobiles", "Bakery", "Chemical", "Construction & Civil",
        "Cosmetic", "Decorators", "E commerce", "Egg & Poultry", "Electronics/ Electricals - FMCD",
        "FMCG & Grocery", "Furniture", "Garment & Textile", "Gas Agency", "Hardware & Tiles",
        "Industrial Goods", "Liquor", "Logistics", "Medical & Hospital", "Milk & Dairy", "NGO",
        "Paper", "Pharma", "Resturent", "Rice & Flour", "Scrap", "Special Purpose", "Sweets",
        "Tyres", "Vegetable & Fruits", "Water", "Personal/Passenger Use", "Government", "No Information"],
}
LABELS = {"activity": "Activity Type", "load": "Average Load", "range": "Average Range",
          "segment": "Segment", "city": "City", "state": "State"}


def validate_settings(settings):
    for key in (*CATALOGS, "pincode", "city", "state"):
        value = settings.get(key, "")
        if not isinstance(value, str) or len(value) > 160:
            raise ValueError(f"Invalid batch setting: {key}")
        if key in CATALOGS and value and value not in CATALOGS[key]:
            raise ValueError(f"Invalid {LABELS[key]} selection.")
    if settings.get("channel") == "BTL Activity" and not settings.get("activity"):
        raise ValueError("BTL Activity ke liye Activity Type select karein.")
    if settings.get("pincode") and not re.fullmatch(r"\d{6}", settings["pincode"]):
        raise ValueError("Pincode mein 6 digits daalein.")
