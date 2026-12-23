import html
from urllib.parse import urlencode

from fastapi import APIRouter, Query
from fastapi.responses import HTMLResponse

from app.core.config import settings

router = APIRouter(tags=["mobile-deep-link"])


@router.get("/reset-password", response_class=HTMLResponse, include_in_schema=False)
def open_mobile_reset_password(token: str = Query(default="")) -> HTMLResponse:
    """App-link launcher: opens the installed WATAN React Native app (or Expo Go in dev)."""
    scheme = (settings.mobile_app_scheme or "watanpaint").strip()
    base = (settings.mobile_deep_link_base or f"{scheme}://reset-password").strip().rstrip("/")
    cleaned_token = token.strip()
    if cleaned_token:
        separator = "&" if "?" in base else "?"
        deep_link = f"{base}{separator}{urlencode({'token': cleaned_token})}"
    else:
        deep_link = base
    safe_link = html.escape(deep_link, quote=True)
    content = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Opening WATAN App…</title>
  <style>
    body {{
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      background: #032a14;
      color: #ffffff;
      text-align: center;
    }}
    .box {{
      width: 100%;
      max-width: 380px;
      background: rgba(11, 61, 37, 0.85);
      border: 1px solid rgba(32, 201, 87, 0.3);
      border-radius: 16px;
      padding: 28px 22px;
    }}
    h1 {{ margin: 0 0 10px; font-size: 20px; }}
    p {{ margin: 0 0 22px; font-size: 14px; color: #b8cfc1; line-height: 1.5; }}
    .btn {{
      display: inline-block;
      width: 100%;
      box-sizing: border-box;
      padding: 14px 18px;
      border-radius: 12px;
      background: #20c957;
      color: #032a14;
      font-size: 15px;
      font-weight: 700;
      text-decoration: none;
    }}
  </style>
</head>
<body>
  <div class="box">
    <h1>Open WATAN App</h1>
    <p>Redirecting you to the WATAN Auto Refinish Paint mobile app to reset your password.</p>
    <a class="btn" href="{safe_link}">Open WATAN App</a>
  </div>
  <script>
    window.location.replace({safe_link!r});
  </script>
</body>
</html>"""
    return HTMLResponse(content=content)
