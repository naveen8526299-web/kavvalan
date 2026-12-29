from .health import router as health_router
from .auth import router as auth_router
from .analyze import router as analyze_router
from .scans import router as scans_router
from .guardian import router as guardian_router
from .threats import router as threats_router
from .admin import router as admin_router
from .trust_scan import router as trust_scan_router

__all__ = [
    "health_router",
    "auth_router",
    "analyze_router",
    "scans_router",
    "guardian_router",
    "threats_router",
    "admin_router",
    "trust_scan_router",
]
