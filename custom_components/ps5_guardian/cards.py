"""Make the bundled Junior cards discoverable without editing dashboards."""
import logging

PATH = "/ps5_guardian_static/guardian-time-card.js"
URL = PATH + "?v=096"


async def register_cards(hass):
    try:
        from homeassistant.components.lovelace.const import LOVELACE_DATA

        collection = hass.data[LOVELACE_DATA].resources
        if not hasattr(collection, "async_create_item"):
            return "manual"
        await collection.async_get_info()
        for item in collection.async_items():
            if item["url"].split("?", 1)[0] != PATH:
                continue
            if item["url"] != URL or item["type"] != "module":
                await collection.async_update_item(item["id"], {"url": URL, "res_type": "module"})
            return "ready"
        await collection.async_create_item({"url": URL, "res_type": "module"})
        return "ready"
    except Exception:
        logging.getLogger(__name__).exception("Junior card registration failed")
        return "manual"
