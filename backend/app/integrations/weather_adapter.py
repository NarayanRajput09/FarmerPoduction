from typing import Any, Dict
import httpx

from app.core.config import settings


def get_centre_weather(latitude: float, longitude: float, district: str) -> Dict[str, Any]:
    """
    Fetch weather info for a procurement centre.
    Uses OpenWeatherMap when WEATHER_API_KEY is configured; otherwise returns a
    clearly labelled demo/unavailable state without fabricating live data.
    """
    if settings.WEATHER_API_KEY:
        try:
            url = f"{settings.WEATHER_API_BASE_URL}/weather"
            resp = httpx.get(
                url,
                params={
                    "lat": latitude,
                    "lon": longitude,
                    "appid": settings.WEATHER_API_KEY,
                    "units": "metric",
                },
                timeout=3.5,
            )
            if resp.status_code == 200:
                data = resp.json()
                main = data.get("main", {})
                weather_list = data.get("weather", [{}])
                desc = weather_list[0].get("description", "Clear").title()
                temp = main.get("temp")
                humidity = main.get("humidity")
                advisory = (
                    "High humidity detected; cover grain during transit."
                    if (humidity or 0) > 75
                    else "Favorable dry weather for grain transport and weighing."
                )
                return {
                    "source": "OpenWeatherMap Live API",
                    "is_live": True,
                    "is_demo": False,
                    "available": True,
                    "temperature_c": temp,
                    "condition": desc,
                    "humidity_pct": humidity,
                    "advisory": advisory,
                }
        except Exception:
            pass

    return {
        "source": "Demo Weather Adapter (No WEATHER_API_KEY configured)",
        "is_live": False,
        "is_demo": True,
        "available": True,
        "temperature_c": 26.5,
        "condition": f"Clear Sky (Demo - {district})",
        "humidity_pct": 42,
        "advisory": "Simulated demo weather: Dry conditions suitable for Mandi arrival. Configure WEATHER_API_KEY for live meteorological data.",
    }
